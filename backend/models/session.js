const mongoose = require("mongoose");

const sessionSchema = new mongoose.Schema(
  {
    sessionId: {
      type: String,
      required: true,
      unique: true,
    },
    userId: {
      type: String,
      required: false,
    },
    startedAt: {
      type: Date,
      default: Date.now,
    },
    lastActivity: {
      type: Date,
      default: Date.now,
    },
    platform: {
      type: String,
      enum: ["website", "qr_mobile", "unknown"],
      default: "unknown",
    },
    location: {
      type: String,
      required: false, // For QR code location
    },
    preferences: {
      language: { type: String, default: "en" },
      userType: { type: String, default: "unknown" },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Session", sessionSchema);
