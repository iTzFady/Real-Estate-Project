const path = require("node:path");
require("dotenv").config({ path: path.join(__dirname, ".env"), quiet: true });
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const helmet = require("helmet");
const { randomUUID } = require("node:crypto");
const { config } = require("./lib/config");
const userRoutes = require("./routes/users");
const developerRoutes = require("./routes/developer");
const projectRoutes = require("./routes/project");
const unitRoutes = require("./routes/unit");
const zoneRoutes = require("./routes/zone");

function createApp() {
  const settings = config();
  const app = express();
  app.disable("x-powered-by");
  // Vercel overwrites X-Forwarded-For; classic local/container hosts retain explicit CIDR trust.
  app.set("trust proxy", process.env.VERCEL === "1" ? 1 : settings.trustProxy);
  app.use((req, res, next) => {
    req.requestId = randomUUID();
    res.setHeader("X-Request-ID", req.requestId);
    const start = process.hrtime.bigint();
    res.on("finish", () => {
      if (process.env.NODE_ENV !== "test")
        console.log(
          JSON.stringify({
            event: "http_request",
            requestId: req.requestId,
            method: req.method,
            route: req.route?.path || "unmatched",
            status: res.statusCode,
            durationMs: Number(process.hrtime.bigint() - start) / 1e6,
          }),
        );
    });
    next();
  });
  app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
  app.use(cors({ origin: settings.origins, credentials: true }));
  app.use(express.json({ limit: "100kb" }));
  app.use(express.urlencoded({ extended: false, limit: "100kb" }));
  app.use("/assets", express.static(path.join(__dirname, "assets")));
  app.use("/uploads", express.static(require("./lib/uploads").root, { maxAge: "1d" }));
  app.use("/api", (req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  });
  app.use("/api/showcase", require("./routes/showcase"));
  app.use("/api/marketplace", require("./routes/marketplace"));
  app.use("/api/users", userRoutes);
  app.use("/api/developer", developerRoutes);
  app.use("/api/project", projectRoutes);
  app.use("/api/unit", unitRoutes);
  app.use("/api/zone", zoneRoutes);
  app.get("/internal/maintenance", async (req, res) => {
    const expected = process.env.CRON_SECRET;
    const supplied = req.get("Authorization") || "";
    const target = Buffer.from(`Bearer ${expected || ""}`);
    const candidate = Buffer.from(supplied);
    const { timingSafeEqual } = require("node:crypto");
    if (!expected || candidate.length !== target.length || !timingSafeEqual(candidate, target))
      return res.status(401).json({ message: "Unauthorized" });
    res.setHeader("Cache-Control", "no-store");
    const result = await require("./services/showcase").cleanupExpired(
      process.env.VERCEL === "1" ? 3 : 50,
    );
    res
      .status(result.failed ? 503 : 200)
      .json({ status: result.failed ? "cleanup_pending" : "ok", ...result });
  });
  app.get("/health", (req, res) => {
    res.setHeader("Cache-Control","no-store");
    const ready = mongoose.connection.readyState === 1;
    res.status(ready ? 200 : 503).json({
      status: ready ? "ok" : "unavailable",
      features: {
        browserSessions: true,
        guestAccess: settings.showcaseEnabled,
        permanentAccounts: settings.production && !settings.showcaseOnly && !!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM && process.env.ACCOUNT_WEB_URL),
      },
      revision:
        process.env.APP_REVISION ||
        process.env.VERCEL_GIT_COMMIT_SHA ||
        process.env.RENDER_GIT_COMMIT ||
        null,
    });
  });
  app.use((req, res) => res.status(404).json({ message: "Route not found" }));
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    const status =
      err.code === "LIMIT_FILE_SIZE"
        ? 413
        : err.status ||
          (["MulterError", "ValidationError", "CastError"].includes(err.name) ? 400 : 500);
    const safeStatus = Number.isInteger(status) && status >= 400 && status <= 599 ? status : 500;
    if (safeStatus >= 500)
      console.error(
        JSON.stringify({ event: "request_error", requestId: req.requestId, type: err.name }),
      );
    const message =
      safeStatus >= 500
        ? "Server error"
        : err.type === "entity.parse.failed"
          ? "Invalid JSON body"
          : err.message;
    res.status(safeStatus).json({ message, requestId: req.requestId });
  });
  return app;
}
module.exports = createApp();
module.exports.createApp = createApp;
