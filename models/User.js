const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true },
    password: { type: String, required: true },
    role: {
      type: String,
      enum: ["CareManager", "Parent", "Child"],
      default: "Parent",
    },
    parentId: { type: String, trim: true, default: null },
    childId: { type: String, trim: true, default: null },
    assignedChild: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    assignedParent: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

userSchema.index(
  { parentId: 1 },
  {
    unique: true,
    partialFilterExpression: { parentId: { $type: "string" } },
  }
);

userSchema.index(
  { childId: 1 },
  {
    unique: true,
    partialFilterExpression: { childId: { $type: "string" } },
  }
);

module.exports = mongoose.model("User", userSchema);
