const express = require("express");
const bcrypt = require("bcryptjs");
const { celebrate, Joi, Segments } = require("celebrate");
const Health = require("../models/Health");
const Emergency = require("../models/Emergency");
const User = require("../models/User");
const { protect, requireRole, requireRoles } = require("../middleware/authMiddleware");
const { analyzeHealthRecords } = require("../utils/healthAnalytics");
const { buildUserPayload } = require("../utils/userPayload");

const router = express.Router();

function buildAlert(heartRate, oxygen, bp) {
  if (oxygen < 92) {
    return {
      level: "critical",
      title: "Critical Alert",
      message: "Oxygen level is below 92%",
    };
  }

  if (heartRate < 50 || heartRate > 110) {
    return {
      level: "alert",
      title: "Heart Rate Alert",
      message: "Heart rate is outside the safe range",
    };
  }

  const [sys, dia] = bp.split("/").map(Number);
  if (sys > 140 || dia > 90) {
    return {
      level: "warning",
      title: "Blood Pressure Warning",
      message: "Blood pressure is above 140/90",
    };
  }

  return {
    level: "normal",
    title: "Normal",
    message: "Vitals are within the normal range",
  };
}

function normalizeRecord(record) {
  return {
    ...record,
    childId: record.childId || record.patientId,
  };
}

function normalizeAlert(record) {
  return {
    ...record,
    childId: record.childId || record.patientId,
    patientId: record.childId || record.patientId,
  };
}

function emitChildEvent(io, eventName, payload) {
  if (!io || !payload.childId) {
    return;
  }

  io.to("role:CareManager").emit(eventName, payload);
  io.to(`child:${payload.childId}`).emit(eventName, payload);
}

function emitManagementUpdate(io, payload = {}) {
  if (!io) {
    return;
  }

  io.to("role:CareManager").emit("management:updated", {
    updatedAt: new Date().toISOString(),
    ...payload,
  });
}

async function getAccessibleChildIds(user) {
  if (user.role === "CareManager") {
    return null;
  }

  if (user.role === "Child") {
    return user.childId ? [user.childId] : [];
  }

  if (user.role === "Parent") {
    if (!user.assignedChild) {
      return [];
    }

    const assignedChild =
      typeof user.assignedChild === "object" && user.assignedChild.childId
        ? user.assignedChild
        : await User.findById(user.assignedChild).select("childId");

    return assignedChild && assignedChild.childId ? [assignedChild.childId] : [];
  }

  return [];
}

async function getScopedHealthRecords(user, childId) {
  const accessibleChildIds = await getAccessibleChildIds(user);
  const query = {};

  if (childId) {
    query.$or = [{ childId }, { patientId: childId }];
  } else if (accessibleChildIds) {
    query.$or = [
      { childId: { $in: accessibleChildIds } },
      { patientId: { $in: accessibleChildIds } },
    ];
  }

  return Health.find(query).sort({ createdAt: -1 });
}

async function getScopedHealthAlerts(user) {
  const accessibleChildIds = await getAccessibleChildIds(user);
  const healthQuery =
    accessibleChildIds === null
      ? { "alert.level": { $ne: "normal" } }
      : {
          "alert.level": { $ne: "normal" },
          $or: [
            { childId: { $in: accessibleChildIds } },
            { patientId: { $in: accessibleChildIds } },
          ],
        };

  return Health.find(healthQuery).sort({ createdAt: -1 }).limit(20);
}

async function getScopedEmergencyAlerts(user) {
  const accessibleChildIds = await getAccessibleChildIds(user);
  const emergencyQuery =
    accessibleChildIds === null
      ? {}
      : {
          $or: [
            { childId: { $in: accessibleChildIds } },
            { patientId: { $in: accessibleChildIds } },
          ],
        };

  return Emergency.find(emergencyQuery)
    .sort({ createdAt: -1 })
    .limit(20)
    .populate("triggeredBy", "name email role");
}

async function getScopedSummary(user, requestedChildId = "") {
  const accessibleChildIds = await getAccessibleChildIds(user);
  const targetChildId =
    user.role === "CareManager" && requestedChildId ? requestedChildId : "";
  const healthQuery =
    targetChildId
      ? {
          $or: [{ childId: targetChildId }, { patientId: targetChildId }],
        }
      : accessibleChildIds === null
      ? {}
      : {
          $or: [
            { childId: { $in: accessibleChildIds } },
            { patientId: { $in: accessibleChildIds } },
          ],
        };
  const alertQuery =
    targetChildId
      ? {
          "alert.level": { $ne: "normal" },
          $or: [{ childId: targetChildId }, { patientId: targetChildId }],
        }
      : accessibleChildIds === null
      ? { "alert.level": { $ne: "normal" } }
      : {
          "alert.level": { $ne: "normal" },
          $or: [
            { childId: { $in: accessibleChildIds } },
            { patientId: { $in: accessibleChildIds } },
          ],
        };
  const emergencyQuery =
    targetChildId
      ? {
          status: "open",
          $or: [{ childId: targetChildId }, { patientId: targetChildId }],
        }
      : accessibleChildIds === null
      ? { status: "open" }
      : {
          status: "open",
          $or: [
            { childId: { $in: accessibleChildIds } },
            { patientId: { $in: accessibleChildIds } },
          ],
        };

  const [totalRecords, openEmergencies, activeAlerts, latestRecord] = await Promise.all([
    Health.countDocuments(healthQuery),
    Emergency.countDocuments(emergencyQuery),
    Health.countDocuments(alertQuery),
    Health.findOne(healthQuery).sort({ createdAt: -1 }),
  ]);

  return {
    totalRecords,
    openEmergencies,
    activeAlerts,
    latestPatientId: latestRecord ? latestRecord.childId || latestRecord.patientId : null,
    lastUpdatedAt: latestRecord ? latestRecord.createdAt : null,
  };
}

async function getScopedAnalysis(user, requestedChildId = "") {
  const records = await getScopedHealthRecords(user, requestedChildId || "");
  return analyzeHealthRecords(records.map((record) => normalizeRecord(record.toObject())));
}

async function getRoleProfile(user) {
  const hydratedUser = await User.findById(user._id)
    .select("-password")
    .populate("assignedChild", "name email role childId")
    .populate("assignedParent", "name email role parentId");

  const accessibleChildIds = await getAccessibleChildIds(hydratedUser);
  let childProfile = null;

  if (hydratedUser.role === "Child") {
    childProfile = {
      id: hydratedUser._id,
      name: hydratedUser.name,
      email: hydratedUser.email,
      childId: hydratedUser.childId,
    };
  } else if (
    hydratedUser.role === "Parent" &&
    hydratedUser.assignedChild &&
    hydratedUser.assignedChild.childId
  ) {
    childProfile = {
      id: hydratedUser.assignedChild._id,
      name: hydratedUser.assignedChild.name,
      email: hydratedUser.assignedChild.email,
      childId: hydratedUser.assignedChild.childId,
    };
  }

  return {
    role: hydratedUser.role,
    accessibleChildIds: accessibleChildIds || [],
    childProfile,
    assignedParent: hydratedUser.assignedParent || null,
    assignedChild: hydratedUser.assignedChild || null,
  };
}

async function hashPassword(password) {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

router.post(
  "/health",
  protect,
  requireRole("CareManager"),
  celebrate({
    [Segments.BODY]: Joi.object({
      childId: Joi.string().trim().required(),
      heartRate: Joi.number().required(),
      oxygen: Joi.number().required(),
      bp: Joi.string().trim().required(),
    }),
  }),
  async (req, res) => {
    const { childId, heartRate, oxygen, bp } = req.body;

    try {
      const child = await User.findOne({ role: "Child", childId });
      if (!child) {
        return res.status(404).json({ message: "Child not found" });
      }

      const cleanedBp = bp.replace(/\s+/g, "");
      const [sysStr, diaStr] = cleanedBp.split("/");
      const sys = Number(sysStr);
      const dia = Number(diaStr);

      if (!sysStr || !diaStr || Number.isNaN(sys) || Number.isNaN(dia)) {
        return res
          .status(400)
          .json({ message: "Blood pressure must be in the form 120/80" });
      }

      const alert = buildAlert(Number(heartRate), Number(oxygen), cleanedBp);

      const healthRecord = await Health.create({
        childId,
        patientId: childId,
        heartRate: Number(heartRate),
        oxygen: Number(oxygen),
        bp: cleanedBp,
        alert,
        createdBy: req.user._id,
      });

      const payload = normalizeRecord(healthRecord.toObject());
      const io = req.app.get("io");
      emitChildEvent(io, "health:created", payload);
      emitChildEvent(io, "analysis:updated", {
        childId,
        analysis: await getScopedAnalysis(req.user, childId),
      });

      if (alert.level !== "normal") {
        emitChildEvent(io, "alert:created", normalizeAlert({
          type: "health",
          id: healthRecord._id,
          childId,
          patientId: childId,
          alert: healthRecord.alert,
          createdAt: healthRecord.createdAt,
        }));
      }

      return res.status(201).json(payload);
    } catch (err) {
      console.error("Create health error:", err.message);
      return res.status(500).json({ message: err.message || "Server error" });
    }
  }
);

router.get("/health", protect, async (req, res) => {
  try {
    const records = await getScopedHealthRecords(req.user);
    return res.json(records.map((record) => normalizeRecord(record.toObject())));
  } catch (err) {
    console.error("Get health error:", err.message);
    return res.status(500).json({ message: "Server error" });
  }
});

router.get("/patient/:id", protect, async (req, res) => {
  try {
    const accessibleChildIds = await getAccessibleChildIds(req.user);
    if (accessibleChildIds && !accessibleChildIds.includes(req.params.id)) {
      return res.status(403).json({ message: "Access denied for this child" });
    }

    const records = await getScopedHealthRecords(req.user, req.params.id);
    return res.json(records.map((record) => normalizeRecord(record.toObject())));
  } catch (err) {
    console.error("Get patient data error:", err.message);
    return res.status(500).json({ message: "Server error" });
  }
});

router.get("/alerts", protect, async (req, res) => {
  try {
    const [healthAlerts, emergencyAlerts] = await Promise.all([
      getScopedHealthAlerts(req.user),
      getScopedEmergencyAlerts(req.user),
    ]);

    const combinedAlerts = [
      ...healthAlerts.map((record) =>
        normalizeAlert({
          type: "health",
          id: record._id,
          childId: record.childId || record.patientId,
          patientId: record.childId || record.patientId,
          createdAt: record.createdAt,
          alert: record.alert,
        })
      ),
      ...emergencyAlerts.map((record) =>
        normalizeAlert({
          type: "emergency",
          id: record._id,
          childId: record.childId || record.patientId,
          patientId: record.childId || record.patientId,
          createdAt: record.createdAt,
          alert: {
            level: "critical",
            title: "Emergency Triggered",
            message: record.message,
          },
          emergency: {
            status: record.status,
            triggeredBy: record.triggeredBy,
            triggeredByRole: record.triggeredByRole,
          },
        })
      ),
    ].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    return res.json(combinedAlerts.slice(0, 25));
  } catch (err) {
    console.error("Get alerts error:", err.message);
    return res.status(500).json({ message: "Server error" });
  }
});

router.post(
  "/emergency",
  protect,
  requireRoles(["Parent", "CareManager", "Child"]),
  celebrate({
    [Segments.BODY]: Joi.object({
      childId: Joi.string().trim().allow("", null),
      message: Joi.string().trim().max(200).default("Emergency assistance requested"),
    }),
  }),
  async (req, res) => {
    try {
      const accessibleChildIds = await getAccessibleChildIds(req.user);
      let childId = req.body.childId ? req.body.childId.trim() : "";

      if (req.user.role !== "CareManager") {
        childId = accessibleChildIds[0] || "";
      }

      if (!childId) {
        return res.status(400).json({ message: "No child is assigned to this account" });
      }

      if (accessibleChildIds && !accessibleChildIds.includes(childId)) {
        return res.status(403).json({ message: "Access denied for this child" });
      }

      const emergency = await Emergency.create({
        childId,
        patientId: childId,
        message: req.body.message,
        triggeredBy: req.user._id,
        triggeredByRole: req.user.role,
      });

      const populatedEmergency = await Emergency.findById(emergency._id).populate(
        "triggeredBy",
        "name email role"
      );

      const payload = normalizeAlert({
        type: "emergency",
        id: populatedEmergency._id,
        childId,
        patientId: childId,
        createdAt: populatedEmergency.createdAt,
        alert: {
          level: "critical",
          title: "Emergency Triggered",
          message: populatedEmergency.message,
        },
        emergency: {
          status: populatedEmergency.status,
          triggeredBy: populatedEmergency.triggeredBy,
          triggeredByRole: populatedEmergency.triggeredByRole,
        },
      });

      const io = req.app.get("io");
      emitChildEvent(io, "emergency:created", payload);
      emitChildEvent(io, "alert:created", payload);

      return res.status(201).json(payload);
    } catch (err) {
      console.error("Create emergency error:", err.message);
      return res.status(500).json({ message: "Server error" });
    }
  }
);

router.get("/dashboard/summary", protect, async (req, res) => {
  try {
    const childId =
      req.user.role === "CareManager" && typeof req.query.childId === "string"
        ? req.query.childId.trim()
        : "";
    const summary = await getScopedSummary(req.user, childId);
    return res.json(summary);
  } catch (err) {
    console.error("Get summary error:", err.message);
    return res.status(500).json({ message: "Server error" });
  }
});

router.get("/dashboard/profile", protect, async (req, res) => {
  try {
    return res.json(await getRoleProfile(req.user));
  } catch (err) {
    console.error("Get profile error:", err.message);
    return res.status(500).json({ message: "Server error" });
  }
});

router.get("/dashboard/analysis", protect, async (req, res) => {
  try {
    const childId =
      req.user.role === "CareManager" && typeof req.query.childId === "string"
        ? req.query.childId.trim()
        : "";

    const analysis = await getScopedAnalysis(req.user, childId);
    return res.json(analysis);
  } catch (err) {
    console.error("Get analysis error:", err.message);
    return res.status(500).json({ message: "Server error" });
  }
});

router.patch(
  "/profile/me",
  protect,
  requireRoles(["Parent", "Child"]),
  celebrate({
    [Segments.BODY]: Joi.object({
      name: Joi.string().trim().min(2).required(),
      email: Joi.string().email().required(),
      password: Joi.string().allow("").min(6),
    }),
  }),
  async (req, res) => {
    try {
      const user = await User.findById(req.user._id);

      if (!user || !["Parent", "Child"].includes(user.role)) {
        return res.status(404).json({ message: "Profile not found" });
      }

      const normalizedEmail = req.body.email.toLowerCase();
      const existingUser = await User.findOne({
        email: normalizedEmail,
        _id: { $ne: user._id },
      });

      if (existingUser) {
        return res.status(400).json({ message: "Email is already in use" });
      }

      user.name = req.body.name.trim();
      user.email = normalizedEmail;

      if (req.body.password && req.body.password.trim()) {
        user.password = await hashPassword(req.body.password.trim());
      }

      await user.save();

      emitManagementUpdate(req.app.get("io"), {
        type: user.role === "Parent" ? "parent-profile-updated" : "child-profile-updated",
        parentId: user.parentId || null,
        childId: user.childId || null,
      });

      const updatedProfile = await getRoleProfile(user);
      const refreshedRequester = await User.findById(user._id)
        .select("-password")
        .populate("assignedChild")
        .populate("assignedParent");

      return res.json({
        message: "Profile updated successfully",
        profile: updatedProfile,
        user: buildUserPayload(refreshedRequester),
      });
    } catch (err) {
      console.error("Update profile error:", err.message);
      return res.status(500).json({ message: "Server error" });
    }
  }
);

module.exports = router;
