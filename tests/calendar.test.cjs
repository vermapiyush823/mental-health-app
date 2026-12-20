const test = require("node:test"),
  assert = require("node:assert/strict");
const { calendar, localDate } = require("../lib/calendar");
const { context } = require("../lib/actions/chatHistoy.action");
const { inputs, save } = require("../lib/actions/AddMoodDetails");
const email = require("../lib/notifications/email.service");
const Mood = require("../database/models/mood").default;
test("rolling local week uses latest per day, preserves gaps, separates scales and redacts chat", () => {
  const week = calendar(
    [
      {
        date: "2026-03-09T02:00Z",
        reported: 2,
        moodInput: { day_rating: "secret" },
      },
      { date: "2026-03-08T06:00Z", reported: 4 },
      { date: "2026-03-03T05:00Z", score: 0 },
      { date: "2026-03-01T19:00Z", reported: 5 },
    ],
    "America/New_York",
    new Date("2026-03-09T04:01Z"),
  );
  assert.equal(week.days[0].date, "2026-03-03");
  assert.equal(week.count, 2);
  assert.equal(week.days[5].entries.length, 2);
  assert.equal(week.days[6].entries.length, 0);
  assert.equal(week.reported, 2);
  assert.equal(week.score, 0);
  assert.equal(week.latest.reported, 2);
  assert.equal(context(), "");
  assert.ok(!context(week).includes("secret"));
  assert.equal(JSON.parse(context(week))[5].reported, 2);
  assert.equal(localDate("2026-01-01T18:30Z", "Asia/Kolkata"), "2026-01-02");
  assert.equal(calendar([], "UTC").reported, null);
});
test("invalid details rejected", () =>
  assert.throws(() => inputs({ day_rating: "day", water_intake: -1 })));
test("lost response, concurrent retries and failed delivery", async (t) => {
  const rows = [],
    u = {
      id: "655555555555555555555555",
      notificationPreference: "email",
      email: "fiction@example.test",
    };
  let sends = 0;
  t.mock.method(email, "sendEmail", async (_, text) => {
    sends++;
    assert.equal(text, "Your check-in was saved.");
    throw Error();
  });
  t.mock.method(Mood, "findOne", (filter) => ({
    sort: () => ({ select: () => ({ _id: u.id }) }),
    lean: () => ({
      moodData: rows.filter(
        (e) => e.submissionId === filter["moodData.submissionId"],
      ),
    }),
  }));
  t.mock.method(Mood, "updateOne", async (filter, op) => {
    assert.equal(filter.userId, u.id);
    if (
      rows.some((e) => e.submissionId === filter["moodData.submissionId"].$ne)
    )
      return { matchedCount: 0 };
    rows.push(op.$push.moodData);
    return { matchedCount: 1 };
  });
  const b = { reported: 2, submissionId: crypto.randomUUID() };
  const [a, c] = await Promise.all([save(b, u), save(b, u)]);
  assert.equal(String(a.entryId), String(c.entryId));
  assert.equal(String((await save(b, u)).entryId), String(a.entryId));
  assert.equal(rows.length, 1);
  assert.equal(sends, 1);
});
test("disabling quick entry keeps the reader and existing records intact", async () => {
  const prior = process.env.NEXT_PUBLIC_QUICK;
  process.env.NEXT_PUBLIC_QUICK = "off";
  try {
    await assert.rejects(
      () =>
        save(
          { submissionId: crypto.randomUUID(), reported: 3 },
          { id: "655555555555555555555555" },
        ),
      /complete the details/,
    );
    const e = { reported: 3, date: new Date().toISOString() };
    assert.equal(calendar([e], "UTC").latest.reported, 3);
  } finally {
    if (prior === undefined) delete process.env.NEXT_PUBLIC_QUICK;
    else process.env.NEXT_PUBLIC_QUICK = prior;
  }
});
