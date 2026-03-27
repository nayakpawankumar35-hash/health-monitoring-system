const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { celebrate, Joi, Segments } = require("celebrate");
const rateLimit = require("express-rate-limit");
const User = require("../models/User");
const { protect } = require("../middleware/authMiddleware");
const { buildUserPayload } = require("../utils/userPayload");

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
});

router.use(authLimiter);

const signToken = (id, role) =>
  jwt.sign({ id, role }, process.env.JWT_SECRET, { expiresIn: "7d" });

router.post(
  "/register",
  celebrate({
    [Segments.BODY]: Joi.object({
      name: Joi.string().min(2).required(),
      email: Joi.string().email().required(),
      password: Joi.string().min(6).required(),
    }),
  }),
  async (req, res) => {
    const { name, email, password } = req.body;

    try {
      const existingUser = await User.findOne({ email: email.toLowerCase() });
      if (existingUser) {
        return res.status(400).json({ message: "User already exists" });
      }

      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(password, salt);

      const user = await User.create({
        name,
        email: email.toLowerCase(),
        password: hashedPassword,
        role: "CareManager",
      });

      const token = signToken(user._id, user.role);

      return res.status(201).json({
        token,
        user: buildUserPayload(user),
      });
    } catch (err) {
      console.error("Register error:", err.message);
      return res.status(500).json({ message: "Server error" });
    }
  }
);

router.post(
  "/login",
  celebrate({
    [Segments.BODY]: Joi.object({
      email: Joi.string().email().required(),
      password: Joi.string().required(),
    }),
  }),
  async (req, res) => {
    const { email, password } = req.body;

    try {
      const user = await User.findOne({ email: email.toLowerCase() })
        .populate("assignedChild")
        .populate("assignedParent");
      if (!user) {
        return res.status(401).json({ message: "Invalid credentials" });
      }

      const isPasswordCorrect = await bcrypt.compare(password, user.password);
      if (!isPasswordCorrect) {
        return res.status(401).json({ message: "Invalid credentials" });
      }

      const token = signToken(user._id, user.role);

      return res.json({
        token,
        user: buildUserPayload(user),
      });
    } catch (err) {
      console.error("Login error:", err.message);
      return res.status(500).json({ message: "Server error" });
    }
  }
);

router.get("/me", protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
      .select("-password")
      .populate("assignedChild")
      .populate("assignedParent");

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    return res.json({ user: buildUserPayload(user) });
  } catch (err) {
    console.error("Get current user error:", err.message);
    return res.status(500).json({ message: "Server error" });
  }
});

module.exports = router;
