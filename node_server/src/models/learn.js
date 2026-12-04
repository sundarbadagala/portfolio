const mongoose = require("mongoose");

const LearnSchema = new mongoose.Schema(
  {
    lesson_id: {
      type: String,
      unique: true,
      index: true,
      required: true,
    },
    topic_id: {
      type: String,
      required: true,
    },
    topic_slug: {
      type: String,
      index: true,
    },
    lesson_number: {
      type: Number,
      required: true,
    },
    slug: {
      type: String,
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "user",
    },
    username: {
      type: String,
      default: "",
    },
    topic: {
      type: String,
      required: true,
      trim: true,
    },
    lesson: {
      type: String,
      required: true,
      trim: true,
    },
    content: {
      type: String,
      required: true,
    },
    date: {
      type: Date,
      default: Date.now,
      immutable: true,
    },
  },
  { collection: "lessons", timestamps: true }
);

LearnSchema.index({ createdAt: -1 });
LearnSchema.index({ topic_id: 1, lesson_number: 1, createdAt: 1 });
LearnSchema.index({ topic: 1, lesson_number: 1, createdAt: 1 });

LearnSchema.set("toJSON", {
  transform: (doc, ret) => {
    delete ret._id;
    delete ret.__v;
    delete ret.createdAt;
    delete ret.updatedAt;
    return ret;
  },
});

LearnSchema.set("toObject", {
  transform: (doc, ret) => {
    delete ret._id;
    delete ret.__v;
    delete ret.createdAt;
    delete ret.updatedAt;
    return ret;
  },
});

module.exports = mongoose.model("learn", LearnSchema);
