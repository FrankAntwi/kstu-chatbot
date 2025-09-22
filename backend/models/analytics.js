const mongoose = require("mongoose");

const analyticsSchema = new mongoose.Schema(
  {
    sessionId: {
      type: String,
      required: true,
    },
    eventType: {
      type: String,
      required: true,
    },
    details: {
      type: mongoose.Schema.Types.Mixed,
      required: false,
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Analytics", analyticsSchema);
