require("dotenv").config();
const bcrypt = require("bcryptjs");
const connectDB = require("../config/db");
const User = require("../models/User");

const run = async () => {
  try {
    await connectDB();

    const name = process.env.SEED_NAME || "Default CareManager";
    const email = (process.env.SEED_EMAIL || "caremanager@example.com").toLowerCase();
    const password = process.env.SEED_PASSWORD || "password123";

    let user = await User.findOne({ email });

    if (!user) {
      const salt = await bcrypt.genSalt(10);
      const hashed = await bcrypt.hash(password, salt);
      user = await User.create({
        name,
        email,
        password: hashed,
        role: "CareManager",
      });
      console.log("Created CareManager:", user.email);
    } else {
      console.log("CareManager already exists:", user.email);
    }

    console.log("Login with:", email, "/", password);
  } catch (err) {
    console.error("Seed failed:", err.message);
  } finally {
    process.exit(0);
  }
};

run();
