import mongoose from "mongoose";
import { createHmac } from "node:crypto";
import { check } from "./auth";

const Attempts =
  mongoose.models.RevibeAttempt ||
  mongoose.model(
    "RevibeAttempt",
    new mongoose.Schema({
      _id: String,
      count: Number,
      expires: { type: Date, expires: 0 },
    }),
  );
// Fixed windows are shared by all workers. Store only keyed identifiers.
export async function limit(key: string, max: number, minutes = 1) {
  const size = minutes * 60000;
  const end = (Math.floor(Date.now() / size) + 1) * size;
  const _id = createHmac("sha256", process.env.JWT_SECRET!)
    .update(key + ":" + end)
    .digest("hex");
  const row = await Attempts.findOneAndUpdate(
    { _id },
    { $inc: { count: 1 }, $setOnInsert: { expires: new Date(end) } },
    { upsert: true, new: true },
  );
  check(row.count <= max, "Too many attempts. Please try again later.", 429);
}
