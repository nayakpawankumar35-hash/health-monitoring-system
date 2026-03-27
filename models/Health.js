const mongoose = require("mongoose");

const healthSchema = new mongoose.Schema(
  {
    childId: { type: String, required: true, trim: true },
    patientId: { type: String, trim: true, default: null },
    heartRate: { type: Number, required: true },
    oxygen: { type: Number, required: true },
    bp: { type: String, required: true }, 
    alert: {
      level: { type: String, default: "normal" },
      title: { type: String, default: "Normal" },
      message: { type: String, default: "" },
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

healthSchema.index({ childId: 1, createdAt: -1 });
healthSchema.index({ patientId: 1, createdAt: -1 });
healthSchema.index({ "alert.level": 1, createdAt: -1 });

module.exports = mongoose.model("Health", healthSchema);
