const mongoose = require("mongoose");

const emergencySchema = new mongoose.Schema(
  {
    childId: { type: String, required: true, trim: true },
    patientId: { type: String, trim: true, default: null },
    message: {
      type: String,
      required: true,
      trim: true,
      default: "Emergency assistance requested",
    },
    status: {
      type: String,
      enum: ["open", "acknowledged"],
      default: "open",
    },
    triggeredBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    triggeredByRole: { type: String, required: true, trim: true },
  },
  { timestamps: true }
);

emergencySchema.index({ createdAt: -1 });
emergencySchema.index({ childId: 1, status: 1 });
emergencySchema.index({ patientId: 1, status: 1 });

module.exports = mongoose.model("Emergency", emergencySchema);
