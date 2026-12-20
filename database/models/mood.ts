import mongoose from "mongoose";

const moodSchema = new mongoose.Schema(
  {
    userId: {
      type: String,
      required: [true, "User ID is required"],
    },
    moodData: [
      {
        submissionId: String,
        revisions: [String],
        reported: Number,
        note: String,
        entryType: String,
        date: {
          type: Date,
          default: Date.now,
        },
        score: {
          type: Number,
        },
        moodInput: {
          day_rating: {
            type: String,
          },
          water_intake: {
            type: Number,
          },
          people_met: {
            type: Number,
          },
          exercise: {
            type: Number,
          },
          sleep: {
            type: Number,
          },
          screen_time: {
            type: Number,
          },
          outdoor_time: {
            type: Number,
          },
          stress_level: {
            type: String,
          },
          food_quality: {
            type: String,
          },
        },
        reccommendations: [
          {
            type: Object,
          },
        ],
      },
    ],
    updatedAt: {
      type: Date,
      default: Date.now,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  },
);
const MoodModel = mongoose.models.Mood || mongoose.model("Mood", moodSchema);
export default MoodModel;
