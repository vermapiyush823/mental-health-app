const fs = require("node:fs");
const { randomBytes } = require("node:crypto");
const { MongoMemoryServer } = require("mongodb-memory-server-core");
const { parse } = require("dotenv");
const key = () => randomBytes(32).toString("hex");
async function start() {
  const file = ".env.development.local";
  const dir = ".revibe-dev";
  const prefix = "mongodb://revibe:";
  const suffix = "@127.0.0.1:27187/ReVibe?authSource=ReVibe";
  if (!fs.existsSync(file)) {
    if (
      fs.existsSync(dir) ||
      process.env.DATABASE_URL ||
      [".env", ".env.local", ".env.development"].some(
        (f) => fs.existsSync(f) && parse(fs.readFileSync(f)).DATABASE_URL,
      )
    )
      throw Error();
    fs.writeFileSync(
      file,
      "DATABASE_URL=" +
        prefix +
        key() +
        suffix +
        "\nJWT_SECRET=" +
        key() +
        "\n",
      { flag: "wx", mode: 0o600 },
    );
  }
  const url = parse(fs.readFileSync(file)).DATABASE_URL;
  if (!url?.startsWith(prefix) || !url.endsWith(suffix)) throw Error();
  fs.mkdirSync(dir + "/db", { recursive: true, mode: 0o700 });
  const admin = dir + "/admin";
  if (!fs.existsSync(admin))
    fs.writeFileSync(admin, key(), { mode: 0o600, flag: "wx" });
  const db = new MongoMemoryServer({
    binary: { downloadDir: process.cwd() + "/node_modules/.cache/mongodb" },
    instance: {
      ip: "127.0.0.1",
      port: 27187,
      dbPath: process.cwd() + "/" + dir + "/db",
      storageEngine: "wiredTiger",
    },
    auth: {
      enable: true,
      customRootPwd: fs.readFileSync(admin, "utf8"),
      extraUsers: [
        {
          createUser: "revibe",
          pwd: new URL(url).password,
          database: "ReVibe",
          roles: [{ role: "readWrite", db: "ReVibe" }],
        },
      ],
    },
  });
  await db.start(true);
  console.log("Revibe development database ready on loopback port 27187.");
  for (const signal of ["SIGTERM", "SIGINT"])
    process.once(signal, () => db.stop({ doCleanup: false }));
}
start().catch(() => {
  console.error(
    "Local database unavailable. Check existing development configuration, database directory and port 27187.",
  );
  process.exitCode = 1;
});
