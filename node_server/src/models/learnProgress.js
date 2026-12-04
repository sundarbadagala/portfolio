const mongoose = require("mongoose");

const LearnProgressSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "auth",
      required: true,
    },
    lesson_id: {
      type: String,
      required: true,
    },
    topic_id: {
      type: String,
      default: "",
    },
    status: {
      type: String,
      enum: ["not_started", "started", "completed"],
      default: "not_started",
    },
    startedAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  { collection: "learn-progress", timestamps: true }
);

LearnProgressSchema.index({ userId: 1, lesson_id: 1 }, { unique: true });
LearnProgressSchema.index({ userId: 1, topic_id: 1 });

module.exports = mongoose.model("learnProgress", LearnProgressSchema);
