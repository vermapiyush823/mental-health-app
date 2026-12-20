import mongoose from "mongoose";
const Counts =
  mongoose.models.CheckInCounts ||
  mongoose.model(
    "CheckInCounts",
    new mongoose.Schema({ _id: String, total: Number }),
  );
// Only allow fixed counter names and bucketed durations. Never include a request or account.
export async function count(
  detailed: boolean,
  event: "opened" | "saved" | "failed" | "email" | "retry" | "edited",
  duration?: number,
) {
  if (process.env.REVIBE_METRICS !== "on") return;
  const key = [
    new Date().toISOString().slice(0, 10),
    detailed ? "detailed" : "quick",
    event,
  ];
  if (duration !== undefined)
    key.push(String(Math.min(60000, 100 * Math.ceil(duration / 100))));
  await Counts.updateOne(
    { _id: key.join("/") },
    { $inc: { total: 1 } },
    { upsert: true },
  ).catch(() => undefined);
}
