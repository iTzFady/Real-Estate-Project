// Initialization is shared by concurrent requests in one instance, and retried after a failure.
function createHandler(initialize) {
  let ready;
  return async (req, res) => {
    try {
      if (!ready)
        ready = Promise.resolve()
          .then(initialize)
          .catch((error) => {
            ready = null;
            throw error;
          });
      const app = await ready;
      return app(req, res);
    } catch (error) {
      console.error(
        JSON.stringify({
          event: "serverless_initialization_failed",
          stage: error.startupStage || "initialization",
          hint: error.startupHint,
          code: error.startupCode,
        }),
      );
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("Content-Type", "application/json");
      res.setHeader("X-Service-Stage", error.startupStage || "initialization");
      if (error.startupCode) res.setHeader("X-Service-Code", error.startupCode);
      if (error.startupStage === "configuration")
        res.setHeader("X-Configuration-Issue", error.startupHint);
      res.statusCode = 503;
      res.end(JSON.stringify({ message: "Service is temporarily unavailable. Please try again." }));
    }
  };
}
module.exports = createHandler(async () => {
  const { startupStep } = require("./lib/startupStep");
  await startupStep("configuration", () => require("./lib/config").validateStartup());
  const app = await startupStep("modules", () => require("./app"));
  await startupStep("database", () => require("./lib/database").initialize());
  await startupStep("storage", () => require("./lib/uploads").verifyStorage());
  return app;
});
module.exports.createHandler = createHandler;
