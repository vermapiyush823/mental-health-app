import { count } from "../metrics";
import { limit } from "../limits";
import { Types } from "mongoose";
import Mood from "../../database/models/mood";
import { field, identifier, check, Body } from "../auth";
import { details, choices, limits, localDate } from "../calendar";
import { sendEmail } from "../notifications/email.service";
import { timezone } from "./GetMoodDetails";
export function inputs(b: Body) {
  check(b && typeof b === "object");
  return Object.fromEntries(
    Object.keys(details).map((key) => {
      const value = b[key];
      if (key === "day_rating") return [key, field(value, 500)];
      if (choices[key]) check(choices[key].includes(value));
      else
        check(
          typeof value === "number" &&
            value >= 0 &&
            value <= limits[key] &&
            (key !== "people_met" || Number.isInteger(value)),
        );
      return [key, value];
    }),
  );
}
export async function save(b: Body, u: any) {
  const start = Date.now();
  try {
    return await persist(b, u, start);
  } catch (error) {
    await count(!!b.moodInput, "failed", Date.now() - start);
    throw error;
  }
}
async function persist(b: Body, u: any, start: number) {
  const userId = u.id,
    submissionId = field(b.submissionId, 64);
  check(/^[a-z0-9-]{16,64}$/i.test(submissionId));
  const reported = b.reported;
  check(Number.isInteger(reported) && reported >= 1 && reported <= 5);
  const zone = timezone(u.zone || b.zone);
  const moodInput = b.moodInput == null ? undefined : inputs(b.moodInput);
  check(
    moodInput || process.env.NEXT_PUBLIC_QUICK !== "off",
    "Please complete the details.",
  );
  const date = new Date();
  const note = field(b.note, 500, true);
  const data = {
    note,
    reported,
    moodInput,
    entryType: moodInput ? "detailed" : "quick",
    date,
  };
  if (b.entryId) {
    const id = identifier(b.entryId);
    const doc = await Mood.findOne(
      { userId, "moodData._id": id },
      { "moodData.$": 1 },
    ).lean<any>();
    const entry = doc?.moodData[0];
    check(entry, "Entry unavailable.", 404);
    if (entry.revisions?.includes(submissionId)) return { entryId: id };
    check(
      localDate(entry.date, zone) === localDate(date, zone) &&
        (!entry.moodInput?.day_rating || moodInput),
      "Reopen your entry and try again.",
      409,
    );
    const result = await Mood.updateOne(
      {
        userId,
        moodData: {
          $elemMatch: {
            _id: id,
            date: entry.date,
            revisions: { $ne: submissionId },
          },
        },
      },
      {
        $set: {
          "moodData.$.reported": reported,
          "moodData.$.note": note,
          "moodData.$.date": date,
          "moodData.$.entryType": data.entryType,
          "moodData.$.moodInput": moodInput,
          "moodData.$.reccommendations": [],
        },
        $unset: { "moodData.$.score": 1 },
        $push: { "moodData.$.revisions": submissionId },
      },
    );
    check(result.matchedCount, "Entry changed. Please retry.", 409);
    await count(!!moodInput, "edited", Date.now() - start);
    return { entryId: id };
  }
  // Reuse the legacy container. A deterministic _id serializes first writes without a migration.
  const existing = await Mood.findOne({ userId })
    .sort({ _id: 1 })
    .select("_id");
  const _id = existing ? existing._id : new Types.ObjectId(userId);
  if (!existing)
    try {
      await Mood.updateOne(
        { _id, userId },
        { $setOnInsert: { userId, moodData: [] } },
        { upsert: true },
      );
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
    }
  const entryId = new Types.ObjectId();
  const result = await Mood.updateOne(
    { _id, userId, "moodData.submissionId": { $ne: submissionId } },
    { $push: { moodData: { ...data, submissionId, _id: entryId } } },
  );
  if (!result.matchedCount) {
    const prior = await Mood.findOne(
      { _id, userId, "moodData.submissionId": submissionId },
      { "moodData.$": 1 },
    ).lean<any>();
    check(prior, "Unable to confirm save.", 409);
    await count(!!moodInput, "retry");
    return { entryId: prior.moodData[0]._id };
  }
  await count(!!moodInput, "saved", Date.now() - start);
  if (u.notificationPreference === "email")
    await sendEmail(u.email, "Your check-in was saved.")
      .then(() => count(!!moodInput, "email"))
      .catch(() => undefined);
  return { entryId };
}
export async function analyze(b: Body, u: any) {
  const id = identifier(b.entryId),
    userId = u.id;
  check(b.consent === true);
  const doc = await Mood.findOne(
    { userId, "moodData._id": id },
    { "moodData.$": 1 },
  ).lean<any>();
  const e = doc?.moodData[0];
  check(e?.moodInput, "Detailed entry required.");
  await limit("analysis:" + u.id, 6);
  const response = await fetch(
    "https://mood-tracker-ee73.onrender.com/predict",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(inputs(e.moodInput)),
      signal: AbortSignal.timeout(15000),
    },
  );
  check(response.ok, "Analysis unavailable. Your entry is saved.", 502);
  const { mood_score: score, recommendations } = await response.json();
  check(
    typeof score === "number" && Number.isFinite(score),
    "Invalid analysis response.",
    502,
  );
  const suggestions = Array.isArray(recommendations)
    ? recommendations
        .slice(0, 10)
        .map((r) => ({ recommendation: field(r.recommendation, 1000) }))
    : [];
  const result = await Mood.updateOne(
    { userId, moodData: { $elemMatch: { _id: id, date: e.date } } },
    {
      $set: {
        "moodData.$.score": score,
        "moodData.$.reccommendations": suggestions,
      },
    },
  );
  check(result.matchedCount, "Entry changed. Reload and try again.", 409);
}
