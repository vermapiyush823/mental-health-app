module.exports = {
  testDir: "./tests",
  testMatch: "**/*.spec.cjs",
  workers: 1,
  timeout: 90000,
  use: {
    channel: "chrome",
    baseURL: "http://127.0.0.1:3498",
    reducedMotion: "reduce",
  },
  webServer: {
    command: "node tests/server.cjs",
    url: "http://127.0.0.1:3498/sign-in",
    reuseExistingServer: process.env.REVIBE_TEST_RUNNING === "1",
    timeout: 120000,
  },
};
