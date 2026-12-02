const { randomBytes, createHash, createCipheriv, createDecipheriv } = require("node:crypto");
const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const Token = require("../models/AccountToken");
const Mail = require("../models/AccountMail");
const RateLimit = require("../models/RateLimit");
const User = require("../models/User");
const v = require("../lib/validation");
const accepted = { message: "If the account is eligible, an email will arrive shortly." };
const digest = (value) => createHash("sha256").update(value).digest("hex");
function key() {
  return createHash("sha256").update(`account-mail-v1:${process.env.JWT_SECRET}`).digest();
}
function encrypt(token) {
  const iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64");
}
function decrypt(value) {
  const data = Buffer.from(value, "base64"),
    cipher = createDecipheriv("aes-256-gcm", key(), data.subarray(0, 12));
  cipher.setAuthTag(data.subarray(12, 28));
  return Buffer.concat([cipher.update(data.subarray(28)), cipher.final()]).toString("utf8");
}
function configured() {
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM || !process.env.ACCOUNT_WEB_URL)
    v.fail("Account email service is unavailable", 503);
}
async function requestMail(user, purpose) {
  configured();
  if (!user || (purpose === "verify" && user.emailVerifiedAt)) return accepted;
  const window = Math.floor(Date.now() / 60000);
  const guard = digest(`account-mail:${user._id}:${purpose}:${window}`);
  try {
    await RateLimit.create({ _id: guard, count: 1, expiresAt: new Date((window + 1) * 60000) });
  } catch (error) {
    if (error.code === 11000) return accepted;
    throw error;
  }
  const token = randomBytes(32).toString("hex"),
    hash = digest(token);
  const expiresAt = new Date(Date.now() + 30 * 60000);
  await mongoose.connection.transaction(async (session) => {
    // Persist hashed redemption secret and encrypted outbox in the same commit.
    await Token.create([{ _id: hash, user: user._id, purpose, expiresAt }], { session });
    await Mail.create(
      [{ _id: hash, user: user._id, purpose, encryptedToken: encrypt(token), expiresAt }],
      { session },
    );
  });
  return accepted;
}
async function forgot(body) {
  v.fields(body, ["email"]);
  const email = v.text(body.email, "email", 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) v.fail("Invalid email");
  return requestMail(await User.findOne({ email, showcaseSession: null }), "reset");
}
function tokenHash(value) {
  if (typeof value !== "string" || !/^[a-f0-9]{64}$/.test(value))
    v.fail("Invalid or expired account link");
  return digest(value);
}
async function redeem(body, purpose) {
  v.fields(body, purpose === "reset" ? ["token", "password"] : ["token"]);
  const hash = tokenHash(body.token);
  let password;
  if (purpose === "reset") {
    if (
      typeof body.password !== "string" ||
      body.password.length < 8 ||
      Buffer.byteLength(body.password) > 72
    )
      v.fail("Password must contain at least 8 characters and at most 72 bytes");
    password = await bcrypt.hash(body.password, 12);
  }
  await mongoose.connection.transaction(async (session) => {
    const token = await Token.findOneAndDelete(
      { _id: hash, purpose, expiresAt: { $gt: new Date() } },
      { session },
    );
    if (!token) v.fail("Invalid or expired account link");
    const result = await User.updateOne(
      { _id: token.user },
      purpose === "reset"
        ? { $set: { password }, $inc: { tokenVersion: 1 } }
        : { $set: { emailVerifiedAt: new Date() } },
      { session },
    );
    if (!result.matchedCount) v.fail("Invalid or expired account link");
    await Token.deleteMany({ user: token.user, purpose }, { session });
    await Mail.updateMany(
      { user: token.user, purpose, state: "pending" },
      { $set: { state: "sent" }, $unset: { encryptedToken: 1 } },
      { session },
    );
  });
  return {
    message:
      purpose === "reset"
        ? "Password updated. Sign in with your new password."
        : "Email address verified.",
  };
}
async function drainMail() {
  if (process.env.SHOWCASE_ONLY === "true") return;
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM || !process.env.ACCOUNT_WEB_URL)
    return;
  for (let i = 0; i < 10; i++) {
    const now = new Date();
    const job = await Mail.findOneAndUpdate(
      {
        state: "pending",
        expiresAt: { $gt: now },
        nextAttemptAt: { $lte: now },
        $or: [{ leaseUntil: { $exists: false } }, { leaseUntil: { $lt: now } }],
      },
      { $set: { leaseUntil: new Date(Date.now() + 60000) }, $inc: { attempts: 1 } },
      { new: true },
    );
    if (!job) return;
    try {
      const user = await User.findById(job.user).select("email");
      if (!user || !(await Token.exists({ _id: job._id }))) {
        await Mail.updateOne(
          { _id: job._id },
          { $set: { state: "sent" }, $unset: { encryptedToken: 1 } },
        );
        continue;
      }
      const link = new URL("/account", process.env.ACCOUNT_WEB_URL);
      // Fragment keeps the bearer secret out of HTTP server/referrer request URLs.
      link.hash = `action=${job.purpose}&token=${decrypt(job.encryptedToken)}`;
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        signal: AbortSignal.timeout(10000),
        redirect: "error",
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
          "Idempotency-Key": `account-${job._id}`,
        },
        body: JSON.stringify({
          from: process.env.EMAIL_FROM,
          to: [user.email],
          subject:
            job.purpose === "reset"
              ? "Reset your Real Estate password"
              : "Verify your Real Estate email",
          text: `Use this link within 30 minutes:\n${link.href}\n\nIf you did not request it, ignore this email.`,
        }),
      });
      if (!response.ok) throw new Error("Email provider rejected request");
      await Mail.updateOne(
        { _id: job._id },
        { $set: { state: "sent" }, $unset: { encryptedToken: 1, leaseUntil: 1 } },
      );
    } catch {
      await Mail.updateOne(
        { _id: job._id },
        {
          $set: {
            state: job.attempts >= 5 ? "failed" : "pending",
            nextAttemptAt: new Date(Date.now() + Math.min(300000, 30000 * 2 ** job.attempts)),
          },
          $unset: { leaseUntil: 1 },
        },
      );
      console.error(
        JSON.stringify({ event: "account_email_delivery_failed", attempts: job.attempts }),
      );
    }
  }
}
function startMailWorker() {
  if (process.env.SHOWCASE_ONLY === "true") return () => {};
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      await drainMail();
    } catch {
      console.error(JSON.stringify({ event: "account_email_worker_failed" }));
    } finally {
      running = false;
    }
  };
  const timer = setInterval(tick, 5000);
  timer.unref();
  void tick();
  return () => clearInterval(timer);
}
module.exports = { forgot, requestMail, redeem, drainMail, startMailWorker };
