const express = require("express");

const {
  register,
  login,
  getProfile,
  verifyToken,
} = require("../controllers/userController");
const auth = require("../middleware/auth");
const router = express.Router();

router.post("/register", register);
router.post("/login", login);
router.get("/profile", auth, getProfile);
router.get("/verify", auth, verifyToken);
module.exports = router;
