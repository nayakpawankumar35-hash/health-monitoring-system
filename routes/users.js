const express = require("express");
const bcrypt = require("bcryptjs");
const { celebrate, Joi, Segments } = require("celebrate");
const { v4: uuidv4 } = require("uuid");
const User = require("../models/User");
const Health = require("../models/Health");
const { protect, requireRole } = require("../middleware/authMiddleware");
const { buildUserPayload } = require("../utils/userPayload");

const router = express.Router();

const parentSchema = Joi.object({
  name: Joi.string().min(2).required(),
  email: Joi.string().email().required(),
  password: Joi.string().min(6).required(),
});

const childSchema = Joi.object({
  name: Joi.string().min(2).required(),
  email: Joi.string().email().required(),
  password: Joi.string().min(6).required(),
});

const assignmentSchema = Joi.object({
  parentUserId: Joi.string().required(),
  childUserId: Joi.string().required(),
});

function generateManagedId(prefix) {
  return `${prefix}-${uuidv4().replace(/-/g, "").slice(0, 8).toUpperCase()}`;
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

async function hashPassword(password) {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

async function ensureEmailAvailable(email) {
  const existingUser = await User.findOne({ email: email.toLowerCase() });
  if (existingUser) {
    throw new Error("User already exists");
  }
}

async function getLatestHealthSummary(childId) {
  const latestRecord = await Health.findOne({
    $or: [{ childId }, { patientId: childId }],
  }).sort({ createdAt: -1 });

  if (!latestRecord) {
    return null;
  }

  return {
    childId,
    heartRate: latestRecord.heartRate,
    oxygen: latestRecord.oxygen,
    bp: latestRecord.bp,
    alert: latestRecord.alert,
    createdAt: latestRecord.createdAt,
  };
}

router.use(protect, requireRole("CareManager"));

router.post(
  "/users/parent",
  celebrate({ [Segments.BODY]: parentSchema }),
  async (req, res) => {
    try {
      await ensureEmailAvailable(req.body.email);

      const user = await User.create({
        name: req.body.name,
        email: req.body.email.toLowerCase(),
        password: await hashPassword(req.body.password),
        role: "Parent",
        parentId: generateManagedId("PAR"),
      });

      emitManagementUpdate(req.app.get("io"), {
        type: "parent-created",
        parentId: user.parentId,
      });

      return res.status(201).json({
        user: buildUserPayload(user),
      });
    } catch (err) {
      if (err.message === "User already exists") {
        return res.status(400).json({ message: err.message });
      }
      console.error("Create parent error:", err.message);
      return res.status(500).json({ message: "Server error" });
    }
  }
);

router.post(
  "/users/child",
  celebrate({ [Segments.BODY]: childSchema }),
  async (req, res) => {
    try {
      await ensureEmailAvailable(req.body.email);

      const user = await User.create({
        name: req.body.name,
        email: req.body.email.toLowerCase(),
        password: await hashPassword(req.body.password),
        role: "Child",
        childId: generateManagedId("CHD"),
      });

      emitManagementUpdate(req.app.get("io"), {
        type: "child-created",
        childId: user.childId,
      });

      return res.status(201).json({
        user: buildUserPayload(user),
      });
    } catch (err) {
      if (err.message === "User already exists") {
        return res.status(400).json({ message: err.message });
      }
      console.error("Create child error:", err.message);
      return res.status(500).json({ message: "Server error" });
    }
  }
);

router.post(
  "/assignments",
  celebrate({ [Segments.BODY]: assignmentSchema }),
  async (req, res) => {
    try {
      const parent = await User.findOne({
        _id: req.body.parentUserId,
        role: "Parent",
      });
      const child = await User.findOne({
        _id: req.body.childUserId,
        role: "Child",
      });

      if (!parent || !child) {
        return res.status(404).json({ message: "Parent or child not found" });
      }

      if (parent.assignedChild && String(parent.assignedChild) !== String(child._id)) {
        await User.findByIdAndUpdate(parent.assignedChild, { assignedParent: null });
      }

      if (child.assignedParent && String(child.assignedParent) !== String(parent._id)) {
        await User.findByIdAndUpdate(child.assignedParent, { assignedChild: null });
      }

      parent.assignedChild = child._id;
      child.assignedParent = parent._id;

      await Promise.all([parent.save(), child.save()]);

      const updatedParent = await User.findById(parent._id).populate("assignedChild");
      const updatedChild = await User.findById(child._id).populate("assignedParent");

      emitManagementUpdate(req.app.get("io"), {
        type: "assignment-updated",
        parentId: updatedParent.parentId,
        childId: updatedChild.childId,
      });

      return res.json({
        parent: buildUserPayload(updatedParent),
        child: buildUserPayload(updatedChild),
      });
    } catch (err) {
      console.error("Assignment error:", err.message);
      return res.status(500).json({ message: "Server error" });
    }
  }
);

router.get("/users/parents", async (req, res) => {
  try {
    const parents = await User.find({ role: "Parent" })
      .sort({ createdAt: -1 })
      .populate("assignedChild");

    return res.json(parents.map((user) => buildUserPayload(user)));
  } catch (err) {
    console.error("List parents error:", err.message);
    return res.status(500).json({ message: "Server error" });
  }
});

router.get("/users/children", async (req, res) => {
  try {
    const children = await User.find({ role: "Child" })
      .sort({ createdAt: -1 })
      .populate("assignedParent");

    const payload = await Promise.all(
      children.map(async (user) => ({
        ...buildUserPayload(user),
        latestHealth: await getLatestHealthSummary(user.childId),
      }))
    );

    return res.json(payload);
  } catch (err) {
    console.error("List children error:", err.message);
    return res.status(500).json({ message: "Server error" });
  }
});

module.exports = router;
