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
router.use(async (req, res, next) => {
  const routePath = req.path.replace(/\/+$/, "").toLowerCase();
  if (
    process.env.SHOWCASE_ONLY === "true" &&
    !["/profile", "/logout", "/verify", "/session"].includes(routePath)
  ) {
    return res.status(403).json({
      message:
        "Open a guest workspace to continue. Account registration is not enabled on this service.",
      requestId: req.requestId,
    });
  }
  if (
    process.env.SHOWCASE_ENABLED === "true" &&
    (req.header("Authorization") || require("../services/browserSession").credential(req)) &&
    ["/register", "/login", "/forgot-password", "/reset-password", "/verify-email"].includes(
      routePath,
    )
  )
    try { await auth.resolve(req); }
    catch(error) {
      // Public credential/recovery routes must remain usable after revocation.
      // Valid guest credentials still fail the route-permission check with 403.
      if(error.status !== 401) return next(error);
    }
  next();
});

router.post("/register", require("../middleware/authLimit"), register);
router.post("/login", require("../middleware/authLimit"), login);
router.post("/logout", auth, logout);
router.get("/profile", auth, getProfile);
router.get("/session", async (req,res,next) => {
  try { await auth.resolve(req); res.json({authenticated:true}); }
  catch(error) {
    if([401,403].includes(error.status)) return res.json({authenticated:false});
    next(error);
  }
});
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
