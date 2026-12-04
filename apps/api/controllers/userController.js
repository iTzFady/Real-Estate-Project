const { randomUUID } = require("node:crypto");
const User = require("../models/User");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const v = require("../lib/validation");
function credentials(body, registering) {
  const data = v.fields(body, registering ? ["name", "email", "password"] : ["email", "password"]);
  const email = v.text(data.email, "email", 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) v.fail("Invalid email");
  if (
    typeof data.password !== "string" ||
    !data.password.length ||
    Buffer.byteLength(data.password) > 72
  ) {
    v.fail("Password must contain at most 72 bytes");
  }
  if (registering && data.password.length < 8)
    v.fail("Password must contain at least 8 characters");
  return {
    email,
    password: data.password,
    ...(registering ? { name: v.text(data.name, "name", 200) } : {}),
  };
}
exports.register = async (req, res, next) => {
  try {
    const { name, email, password } = credentials(req.body, true);
    if (await User.exists({ email })) {
      return res.status(400).json({ error: "Email already in use", code: "EMAIL_ALREADY_USED" });
    }
    await User.create({ name, email, password: await bcrypt.hash(password, 12), role: "user" });
    res.status(201).json({ message: "User Registered", code: "USER_REGISTERED" });
  } catch (error) {
    if (error.code === 11000)
      return res.status(400).json({ error: "Email already in use", code: "EMAIL_ALREADY_USED" });
    next(error);
  }
};
exports.login = async (req, res) => {
  const { email, password } = credentials(req.body, false);
  const user = await User.findOne({ email, showcaseSession: null });
  if (!user || !(await bcrypt.compare(password, user.password))) {
    return res.status(401).json({ error: "Wrong email or password", code: "INVALID_CREDENTIALS" });
  }
  const token = jwt.sign(
    { id: user._id.toString(), tokenVersion: user.tokenVersion || 0 },
    process.env.JWT_SECRET,
    {
      expiresIn: "24h",
      algorithm: "HS256",
      jwtid: randomUUID(),
    },
  );
  res.json(await require("../services/browserSession").response(req, res, {
    token,
    user: { id: user._id, name: user.name, role: user.role },
    code: "LOGIN_SUCCESSFUL",
  }));
};
exports.getProfile = (req, res) =>
  res.json({
    id: req.user._id,
    name: req.user.name,
    email: req.user.email,
    role: req.user.role,
    emailVerified: !!req.user.emailVerifiedAt,
    isShowcase: !!req.user.showcaseSession,
    canReviewAgencies:
      req.user.role === "admin" || !!(req.user.showcaseSession && req.user.showcaseReviewer),
  });
exports.verifyToken = (req, res) => res.json({ valid: true });

exports.logout = async (req, res) => {
  if (req.browserSessionId) {
    await require("../services/browserSession").clear(req,res);
    return res.status(204).send();
  }
  // Expiring tokens created by this API have exp; reject nonexpiring legacy JWTs.
  if (!Number.isFinite(req.tokenExpiresAt)) v.fail("Token has no expiration");
  await require("../models/RevokedToken").updateOne(
    { _id: req.tokenHash },
    { $set: { expiresAt: new Date(req.tokenExpiresAt * 1000) } },
    { upsert: true },
  );
  res.status(204).send();
};
