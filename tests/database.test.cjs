const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const { databaseFailure, connectToDatabase } = require("../lib/mongoose");
const { route } = require("../lib/auth");
test("database errors use safe messages and failed connections can retry", async (t) => {
  const original = process.env.DATABASE_URL;
  const env = process.env.NODE_ENV;
  t.after(() => {
    if (original === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = original;
    if (env === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = env;
  });
  process.env.NODE_ENV = "development";
  delete process.env.DATABASE_URL;
  await assert.rejects(connectToDatabase(), { reason: "missing" });
  process.env.DATABASE_URL =
    "mongodb+srv://user:example@test@fictional.invalid";
  await assert.rejects(connectToDatabase(), { reason: "delimiter" });
  process.env.DATABASE_URL =
    "mongodb+srv://user:example%40test@fictional.invalid/?appName=example@test";
  let attempts = 0;
  t.mock.method(mongoose, "connect", async () => {
    if (++attempts === 1)
      throw Object.assign(Error("fictional.invalid"), { code: "ENOTFOUND" });
    return mongoose;
  });
  const endpoint = route(async () => {
    await connectToDatabase();
  }, true);
  const request = new Request("http://localhost/test");
  const [response, other] = await Promise.all([
    endpoint(request),
    endpoint(request),
  ]);
  assert.equal(attempts, 1);
  assert.equal(other.status, 503);
  assert.equal(response.status, 503);
  assert.equal(response.headers.get("Retry-After"), "5");
  const data = await response.json();
  assert.match(data.error, /hostname/);
  assert.doesNotMatch(data.error, /fictional/);
  assert.equal((await endpoint(request)).status, 200);
  assert.equal(attempts, 2);
  process.env.NODE_ENV = "production";
  assert.doesNotMatch(
    databaseFailure({ code: "ENOTFOUND" }).publicMessage,
    /hostname|DATABASE_URL/,
  );
});
