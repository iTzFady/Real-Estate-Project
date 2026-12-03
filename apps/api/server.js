const path = require("node:path");
require("dotenv").config({ path: path.join(__dirname, ".env"), quiet: true });
const mongoose = require("mongoose");

async function start() {
  const settings = require("./lib/config").validateStartup();
  const app = require("./app");
  await require("./lib/database").initialize();
  await require("./lib/uploads").verifyStorage();
  const server = app.listen(settings.port, () => console.log("API listening"));
  const stopShowcaseWorker = require("./services/showcase").startCleanupWorker();
  const stopMailWorker = require("./services/account").startMailWorker();
  let stopping = false;
  const stop = () => {
    if (stopping) return;
    stopping = true;
    stopMailWorker();
    stopShowcaseWorker();
    const timeout = setTimeout(() => process.exit(1), 10000);
    timeout.unref();
    server.close(async () => {
      await mongoose.disconnect();
      clearTimeout(timeout);
      process.exit(0);
    });
  };
  server.requestTimeout = 30000;
  server.headersTimeout = 15000;
  server.keepAliveTimeout = 5000;
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
}

start().catch(async (error) => {
  console.error("API startup failed:", error.message);
  await mongoose.disconnect();
  process.exitCode = 1;
});
