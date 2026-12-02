const jwt = require("jsonwebtoken");
const { createHash } = require("node:crypto");
const RevokedToken = require("../models/RevokedToken");
const User = require("../models/User");
module.exports = async (req, res, next) => {
  const header = req.header("Authorization");
  if (!header || !/^Bearer \S+$/.test(header)) {
    return res.status(401).json({
      message: "Authentication required",
      requestId: req.requestId,
      error: "Bearer token required",
      code: "INVALID_TOKEN",
    });
  }
  let decoded;
  try {
    decoded = jwt.verify(header.slice(7), process.env.JWT_SECRET, { algorithms: ["HS256"] });
  } catch {
    return res.status(401).json({
      message: "Authentication required",
      requestId: req.requestId,
      error: "Invalid token",
      code: "INVALID_TOKEN",
    });
  }
  if (typeof decoded.id !== "string" || !/^[a-f\d]{24}$/i.test(decoded.id)) {
    return res.status(401).json({
      message: "Authentication required",
      requestId: req.requestId,
      error: "Invalid token",
      code: "INVALID_TOKEN",
    });
  }
  try {
    req.tokenHash = createHash("sha256").update(header.slice(7)).digest("hex");
    req.tokenExpiresAt = decoded.exp;
    if (await RevokedToken.exists({ _id: req.tokenHash }))
      return res.status(401).json({
        message: "Authentication required",
        requestId: req.requestId,
        error: "Token revoked",
        code: "INVALID_TOKEN",
      });
    const user = await User.findById(decoded.id).select("-password");
    if (!user)
      return res.status(401).json({
        message: "Authentication required",
        requestId: req.requestId,
        error: "User not found",
        code: "INVALID_TOKEN",
      });
    if ((decoded.tokenVersion || 0) !== (user.tokenVersion || 0))
      return res.status(401).json({
        message: "Authentication required",
        requestId: req.requestId,
        error: "Session expired",
        code: "INVALID_TOKEN",
      });
    const showcase = require("../services/showcase");
    if (user.showcaseSession) {
      if (process.env.SHOWCASE_ENABLED !== "true")
        throw Object.assign(new Error("Guest session is no longer available"), { status: 401 });
      await showcase.active(user);
      const permitted =
        req.baseUrl === "/api/marketplace" ||
        req.baseUrl === "/api/showcase" ||
        (req.baseUrl === "/api/users" &&
          ["/profile", "/logout", "/verify"].includes(req.path.replace(/\/+$/, "").toLowerCase()));
      if (!permitted)
        throw Object.assign(new Error("This feature is not available to guest accounts"), {
          status: 403,
        });
    } else if (process.env.SHOWCASE_ONLY === "true") {
      throw Object.assign(new Error("Open a guest workspace to continue"), {
        status: 403,
      });
    }
    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
};
