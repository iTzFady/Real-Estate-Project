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
    } catch {
      console.error(JSON.stringify({ event: "serverless_initialization_failed" }));
      res.setHeader("Cache-Control", "no-store");
      res.statusCode = 503;
      res.end(JSON.stringify({ message: "Service is temporarily unavailable. Please try again." }));
    }
  };
}
module.exports = createHandler(async () => {
  require("./lib/config").validateStartup();
  const app = require("./app");
  await require("./lib/database").initialize();
  await require("./lib/uploads").verifyStorage();
  return app;
});
module.exports.createHandler = createHandler;
