// Read-only diagnostics. Never print connection strings or driver errors.
const { loadEnvConfig } = require("@next/env");
const { MongoClient } = require("mongoose").mongo;
const { hasExtraDelimiter } = require("../lib/database-url");

async function check() {
  loadEnvConfig(process.cwd(), true);
  const uri = process.env.DATABASE_URL;
  if (!uri) throw new Error("missing");
  if (hasExtraDelimiter(uri))
    throw Object.assign(new Error(), { code: "BAD_DELIMITER" });
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
  try {
    await client.connect();
    console.log("MongoDB driver connected.");
    const db = client.db("ReVibe");
    await db.command({ ping: 1 });
    await db
      .collection("users")
      .findOne({ _id: null }, { projection: { _id: 1 } });
    console.log("Connection and ReVibe read access verified.");
  } finally {
    await client.close();
  }
}
check().catch((error) => {
  let reason =
    "Connection failed. Check database availability and network access.";
  if (!process.env.DATABASE_URL) reason = "DATABASE_URL is missing.";
  else if (error.code === "BAD_DELIMITER")
    reason =
      "Encode @ inside the DATABASE_URL username or password as %40. Keep the final @ before the hostname.";
  else if (["ENOTFOUND", "ENODATA", "EAI_AGAIN"].includes(error.code))
    reason =
      "Hostname lookup failed. Check Atlas cluster status, the connection hostname and DNS.";
  else if ([18, 8000].includes(error.code))
    reason =
      "Authentication failed. Verify the database user and authentication database.";
  else if (error.code === 13) reason = "The database user cannot read ReVibe.";
  else if (error.name === "MongoParseError" || error.code === "ERR_INVALID_URL")
    reason = "DATABASE_URL has an invalid format.";
  console.error(reason);
  process.exitCode = 1;
});
