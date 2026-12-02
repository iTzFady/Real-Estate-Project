const express = require("express");

const {
  register,
  login,
  getProfile,
  verifyToken,
  logout,
} = require("../controllers/userController");
const auth = require("../middleware/auth");
const router = express.Router();
router.use((req, res, next) => {
  const routePath = req.path.replace(/\/+$/, "").toLowerCase();
  if (
    process.env.SHOWCASE_ONLY === "true" &&
    !["/profile", "/logout", "/verify"].includes(routePath)
  ) {
    return res.status(403).json({
      message:
        "Open a guest workspace to continue. Account registration is not enabled on this service.",
      requestId: req.requestId,
    });
  }
  if (
    process.env.SHOWCASE_ENABLED === "true" &&
    req.header("Authorization") &&
    ["/register", "/login", "/forgot-password", "/reset-password", "/verify-email"].includes(
      routePath,
    )
  )
    return auth(req, res, next);
  next();
});

router.post("/register", require("../middleware/authLimit"), register);
router.post("/login", require("../middleware/authLimit"), login);
router.post("/logout", auth, logout);
router.get("/profile", auth, getProfile);
router.get("/verify", auth, verifyToken);
const account = require("../services/account");
const authLimit = require("../middleware/authLimit");
router.post("/forgot-password", authLimit, async (req, res) =>
  res.status(202).json(await account.forgot(req.body)),
);
router.post("/reset-password", authLimit, async (req, res) =>
  res.json(await account.redeem(req.body, "reset")),
);
router.post("/verify-email", authLimit, async (req, res) =>
  res.json(await account.redeem(req.body, "verify")),
);
router.post("/request-verification", authLimit, auth, async (req, res) =>
  res.status(202).json(await account.requestMail(req.user, "verify")),
);
module.exports = router;
