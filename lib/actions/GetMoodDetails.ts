import Mood from "../../database/models/mood";
import { calendar, Entry, localDate } from "../calendar";
import { field, check } from "../auth";
export function timezone(value: unknown) {
  const zone = field(value || "UTC", 80);
  try {
    localDate(new Date(), zone);
  } catch {
    check(false, "Choose a valid time zone.");
  }
  return zone;
}
export async function summary(userId: string, zone: string, length = 7) {
  const cutoff = Date.now() - (length + 2) * 86400000;
  const docs = await Mood.aggregate([
    { $match: { userId } },
    {
      $project: {
        moodData: {
          $filter: {
            input: "$moodData",
            as: "entry",
            cond: { $gte: ["$$entry.date", new Date(cutoff)] },
          },
        },
      },
    },
  ]);
  const entries = docs
    .flatMap((d) => d.moodData)
    .filter((e) => +new Date(e.date) >= cutoff)
    .map((e) => ({
      ...e,
      _id: String(e._id),
      entryType: e.entryType || "detailed",
    })) as Entry[];
  return calendar(entries, zone, new Date(), length);
}
