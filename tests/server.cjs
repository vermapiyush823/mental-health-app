const { MongoMemoryServer } = require("mongodb-memory-server-core");
const { spawn } = require("node:child_process");
const { randomBytes } = require("node:crypto");
async function start() {
  const db = await MongoMemoryServer.create({
    binary: { downloadDir: process.cwd() + "/node_modules/.cache/mongodb" },
  });
  const server = spawn(
    process.execPath,
    [
      require.resolve("next/dist/bin/next"),
      "start",
      "-H",
      "127.0.0.1",
      "-p",
      "3498",
    ],
    {
      stdio: "inherit",
      env: {
        ...process.env,
        JWT_SECRET: randomBytes(48).toString("hex"),
        DATABASE_URL: db.getUri(),
        EMAIL: "",
        PASS: "",
        REDIS_URL: "",
        NVIDIA_API_KEY: "",
        REVIEWER_IDS: "",
        NODE_ENV: "production",
      },
    },
  );
  for (const signal of ["SIGTERM", "SIGINT"])
    process.once(signal, () => server.kill(signal));
  server.on("exit", async (code) => {
    await db.stop();
    process.exit(code || 0);
  });
}
start();
