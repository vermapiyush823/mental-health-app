const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server-core");
const { randomUUID } = require("node:crypto");
const jar = new Map();
require("next/headers");
require.cache[require.resolve("next/headers")].exports = {
  cookies: async () => ({
    get: (k) => (jar.has(k) ? { value: jar.get(k) } : undefined),
    set: (k, v) => jar.set(k, v),
    delete: (k) => jar.delete(k),
  }),
};
const { auth } = require("../lib/actions/auth/auth.actions");
const { account } = require("../lib/auth");
const { community } = require("../lib/actions/communityChat.action");
const { ask, history } = require("../lib/actions/chatHistoy.action");
const { analyze } = require("../lib/actions/AddMoodDetails");
const { summary } = require("../lib/actions/GetMoodDetails");
const Mood = require("../database/models/mood").default;
const nvidia = require("../lib/nvidia");
const mail = require("../lib/notifications/email.service");
async function request(handler, body, status = 200) {
  const req = new Request("http://localhost/api/test", {
    method: body ? "POST" : "GET",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const res = await handler(req);
  assert.equal(res.status, status);
  return res.json();
}
const person = () => ({
  name: "Test",
  age: 25,
  gender: "Private",
  email: randomUUID() + "@example.test",
  password: randomUUID(),
});
test("isolated service contracts", async (t) => {
  const db = await MongoMemoryServer.create({
    binary: { downloadDir: process.cwd() + "/node_modules/.cache/mongodb" },
  });
  t.after(async () => {
    await mongoose.disconnect();
    await db.stop();
  });
  Object.assign(process.env, {
    JWT_SECRET: randomUUID(),
    DATABASE_URL: db.getUri(),
    REDIS_URL: "",
    NVIDIA_API_KEY: "synthetic",
    EMAIL: "fake@example.test",
    PASS: "synthetic",
  });
  const a = person(),
    b = person();
  await t.test(
    "short signing secret fails before creating an account",
    async () => {
      const secret = process.env.JWT_SECRET;
      try {
        process.env.JWT_SECRET = "too-short";
        await request(auth("signup"), a, 503);
      } finally {
        process.env.JWT_SECRET = secret;
      }
    },
  );
  await request(auth("signup"), a);
  const user = await account();
  const old = jar.get("token");
  let otp;
  t.mock.method(mail, "sendEmail", async (_, text) => {
    otp = text.match(/\d{6}/)[0];
  });
  await t.test(
    "OTP is bound to email, one-use and revokes the former session",
    async () => {
      await request(auth("otp"), { email: a.email });
      await request(auth("verify-otp"), { email: b.email, otp }, 400);
      await request(auth("verify-otp"), { email: a.email, otp });
      const proof = jar.get("reset");
      const next = { email: a.email, password: randomUUID() };
      await request(auth("change-pass"), next);
      assert.equal(await account(), null);
      jar.set("reset", proof);
      await request(auth("change-pass"), next, 400);
      await request(auth("signin"), next);
      assert.notEqual(jar.get("token"), old);
    },
  );
  const entry = {
    _id: new mongoose.Types.ObjectId(),
    date: new Date(),
    score: 0,
    note: "private test note",
    moodInput: {
      day_rating: "private description",
      water_intake: 1,
      people_met: 1,
      exercise: 1,
      sleep: 1,
      screen_time: 1,
      outdoor_time: 1,
      stress_level: "Low",
      food_quality: "Moderate",
    },
  };
  await Mood.collection.insertOne({ userId: user.id, moodData: [entry] });
  await t.test(
    "legacy detail survives predictor outage and analysis retries against same id",
    async (t) => {
      const body = { entryId: String(entry._id), consent: true };
      let online = false;
      t.mock.method(global, "fetch", async (url, opts) => {
        assert.deepEqual(JSON.parse(opts.body), entry.moodInput);
        return online
          ? Response.json({
              mood_score: 3,
              recommendations: [{ recommendation: "Test suggestion" }],
            })
          : new Response(null, { status: 503 });
      });
      await assert.rejects(() => analyze(body, user));
      const prior = await summary(user.id, "UTC");
      assert.equal(prior.latest.score, 0);
      assert.equal(prior.latest.entryType, "detailed");
      assert.equal(prior.reported, null);
      online = true;
      await analyze(body, user);
      const updated = await summary(user.id, "UTC");
      assert.equal(updated.latest.score, 3);
      assert.equal(updated.latest._id, body.entryId);
    },
  );
  await t.test(
    "inspect NVIDIA context and independent history opt-in",
    async (t) => {
      const calls = [];
      const decisions = [];
      t.mock.method(nvidia, "postNvidia", async (endpoint, payload, key) => {
        assert.equal(key, "synthetic");
        if (endpoint === "systemone") {
          decisions.push(payload);
          assert.equal(payload.model, "nvidia/nemotron-3.5-decision-8b");
          return { answers: { wants_suggestions: { noul: 0.8 } } };
        }
        assert.equal(endpoint, "chat/completions");
        assert.equal(payload.model, nvidia.chatModel);
        calls.push(JSON.stringify(payload));
        return { choices: [{ message: { content: "Test reply" } }] };
      });
      const chat = {
        chatId: randomUUID(),
        messages: ["Test message"],
        consent: true,
      };
      await request(ask, chat);
      await request(ask, { ...chat, share: true });
      assert.equal((await request(history)).length, 0);
      await request(ask, { ...chat, history: true });
      assert.equal((await request(history)).length, 1);
      assert.ok(
        !calls[0].includes("calculated") && !calls[2].includes("calculated"),
      );
      assert.ok(calls[1].includes("calculated"));
      assert.equal(decisions.length, 3);
      assert.ok(
        decisions.every(
          (d) =>
            d.state === "Test message" &&
            !JSON.stringify(d).includes("calculated"),
        ),
      );
      assert.ok(calls[0].includes("optional next step"));
      assert.ok(
        calls.every(
          (c) =>
            !c.includes("private test note") &&
            !c.includes("private description") &&
            !c.includes("Test suggestion") &&
            !c.includes(user.id),
        ),
      );
    },
  );
  await t.test(
    "one moderation receipt and assigned reviewer only",
    async () => {
      process.env.REVIEWER_IDS = user.id;
      const reviewer = jar.get("token");
      await request(community("add"), { message: "Sample" });
      await request(auth("signup"), b);
      const report = (await request(community("get"))).messages[0]._id;
      const result = await request(community("add"), { report });
      assert.deepEqual(await request(community("add"), { report }), result);
      assert.equal((await request(community("get"))).queue.length, 0);
      await request(community("add"), { resolve: result.receipt }, 403);
      jar.set("token", reviewer);
      assert.equal((await request(community("get"))).queue.length, 1);
      await request(community("add"), { resolve: result.receipt });
      assert.equal((await request(community("get"))).queue.length, 0);
    },
  );
});
