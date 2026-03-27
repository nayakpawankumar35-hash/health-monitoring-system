require("dotenv").config();
const mongoose = require("mongoose");
const connectDB = require("../config/db");
const User = require("../models/User");
const Health = require("../models/Health");
const Emergency = require("../models/Emergency");

const run = async () => {
  try {
    await connectDB();

    await Promise.all([
      User.deleteMany({}),
      Health.deleteMany({}),
      Emergency.deleteMany({}),
    ]);

    console.log("Database cleared: users, health records, and emergencies removed.");
  } catch (err) {
    console.error("Clear database failed:", err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
};

run();
