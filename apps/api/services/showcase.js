const mongoose = require("mongoose");
const { createHmac, randomBytes, randomUUID } = require("node:crypto");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");
const Session = require("../models/ShowcaseSession");
const User = require("../models/User");
const Agency = require("../models/marketplace/Agency");
const Listing = require("../models/marketplace/Listing");
const Inquiry = require("../models/marketplace/Inquiry");
const Activity = require("../models/marketplace/InquiryActivity");
const Audit = require("../models/marketplace/AuditEvent");
const RateLimit = require("../models/RateLimit");
const v = require("../lib/validation");
const enabled = () => process.env.SHOWCASE_ENABLED === "true";
const scope = (user) => user?.showcaseSession || null;
const sameScope = (left, right) => String(scope(left)) === String(scope(right));
function requireEnabled() {
  if (!enabled()) v.fail("Guest access is not enabled", 404);
}
async function active(user, session = null) {
  requireEnabled();
  if (!user.showcaseSession) v.fail("A guest session is required", 403);
  const record = await Session.findOne({
    _id: user.showcaseSession,
    expiresAt: { $gt: new Date() },
  }).session(session);
  if (!record || !record.roles.some((role) => String(role.user) === String(user._id)))
    v.fail("Your session expired. Start a new workspace.", 401);
  return record;
}
function payload(record, user, includeToken = false) {
  const result = {
    expiresAt: record.expiresAt,
    roles: record.roles.map((role) => ({ id: role.user, label: role.label })),
    currentRoleId: user._id,
  };
  if (includeToken)
    result.token = jwt.sign(
      { id: String(user._id), tokenVersion: user.tokenVersion || 0 },
      process.env.JWT_SECRET,
      {
        algorithm: "HS256",
        expiresIn: Math.max(1, Math.floor((record.expiresAt.getTime() - Date.now()) / 1000)),
        jwtid: randomUUID(),
      },
    );
  return result;
}
async function admission(ip) {
  const now = Date.now(),
    bucket = Math.floor(now / 3600000);
  const id = createHmac("sha256", process.env.JWT_SECRET)
    .update(`showcase:${ip}:${bucket}`)
    .digest("hex");
  const update = {
    $inc: { count: 1 },
    $setOnInsert: { expiresAt: new Date((bucket + 1) * 3600000) },
  };
  let count;
  try {
    count = await RateLimit.findByIdAndUpdate(id, update, { upsert: true, new: true });
  } catch (error) {
    if (error.code !== 11000) throw error;
    count = await RateLimit.findByIdAndUpdate(id, { $inc: { count: 1 } }, { new: true });
  }
  if (count.count > 10) v.fail("Session start limit reached. Please return later.", 429);
}
async function create(ip, body) {
  requireEnabled();
  v.fields(body || {}, [], true);
  await admission(ip);
  await cleanupExpired(process.env.VERCEL === "1" ? 3 : 50);
  const occupied = new Set(
    (await Session.find({}).select("slot").lean()).map((record) => record.slot),
  );
  const slots = Array.from({ length: 50 }, (_, i) => i).filter((i) => !occupied.has(i));
  const password = slots.length ? await bcrypt.hash(randomBytes(32).toString("hex"), 12) : null;
  for (const slot of slots) {
    try {
      return await mongoose.connection.transaction(async (session) => {
        const id = new mongoose.Types.ObjectId();
        const identities = [
          ["Amina Hassan", "Buyer"],
          ["Omar Nabil", "Egypt agency owner"],
          ["Lena Fischer", "Germany agency owner"],
          ["Youssef Adel", "Egypt agency agent"],
          ["Maya Saleh", "Agency reviewer"],
        ];
        const users = await User.create(
          identities.map(([name], i) => ({
            name,
            email: `${["amina", "omar", "lena", "youssef", "maya"][i]}.${String(id)}@example.invalid`,
            password,
            role: "user",
            showcaseReviewer: i === 4,
            emailVerifiedAt: new Date(),
            showcaseSession: id,
          })),
          { session, ordered: true },
        );
        const agencies = await Agency.create(
          [
            {
              name: "Cairo Estates",
              country: "EG",
              owner: users[1]._id,
              status: "active",
              showcaseSession: id,
              members: [
                { user: users[1]._id, role: "owner" },
                { user: users[3]._id, role: "agent" },
              ],
            },
            {
              name: "Berlin Living",
              country: "DE",
              owner: users[2]._id,
              status: "active",
              showcaseSession: id,
              members: [{ user: users[2]._id, role: "owner" }],
            },
          ],
          { session, ordered: true },
        );
        const titles = [
          "Garden terrace apartment",
          "A bright home in the city",
          "Room to start your next chapter",
          "Courtyard apartment in Berlin",
          "A home with a quieter outlook",
          "Light-filled city apartment",
        ];
        const listings = await Listing.create(
          titles.map((title, i) => ({
            agency: agencies[i < 3 ? 0 : 1]._id,
            showcaseSession: id,
            reference: `${i < 3 ? "CE" : "BL"}-${101 + i}`,
            title,
            description:
              "A thoughtfully arranged home with generous living space and natural light. Explore the property details and contact the agency to discuss your requirements or arrange a viewing.",
            country: i < 3 ? "EG" : "DE",
            city: i < 3 ? "Cairo" : "Berlin",
            address: i < 3 ? "Garden District, Cairo" : "Prenzlauer Berg, Berlin",
            propertyType: i % 3 === 2 ? "house" : "apartment",
            offerType: i % 3 === 1 ? "rent" : "sale",
            price: [825000000, 3250000, 1245000000, 48500000, 145000, 72500000][i],
            currency: i < 3 ? "EGP" : "EUR",
            area: [125, 88, 210, 96, 65, 142][i],
            areaUnit: "sqm",
            bedrooms: (i % 3) + 1,
            bathrooms: (i % 2) + 1,
            ...(i % 3 === 1 ? { rentPeriod: "month" } : {}),
            images: ["assets/showcase/property.jpg"],
            status: "published",
            marketingAuthorized: true,
            publishedAt: new Date(),
          })),
          { session, ordered: true },
        );
        await Inquiry.create(
          [
            {
              agency: agencies[0]._id,
              listing: listings[0]._id,
              customer: users[0]._id,
              message: "Could we arrange a viewing this week?",
            },
          ],
          { session, ordered: true },
        );
        const [record] = await Session.create(
          [
            {
              _id: id,
              slot,
              expiresAt: new Date(Date.now() + 2 * 3600000),
              roles: users.map((user, i) => ({ user: user._id, label: identities[i][1] })),
            },
          ],
          { session, ordered: true },
        );
        return payload(record, users[0], true);
      });
    } catch (error) {
      if (error.code !== 11000) throw error;
    }
  }
  v.fail("All guest workspaces are in use. Please try again later.", 429);
}
async function current(user) {
  return payload(await active(user), user);
}
async function switchRole(user, body) {
  v.fields(body, ["userId"]);
  const id = v.objectId(body.userId, "userId"),
    record = await active(user);
  if (!record.roles.some((role) => String(role.user) === id))
    v.fail("This workspace is not available to your account", 403);
  const target = await User.findOne({ _id: id, showcaseSession: record._id });
  if (!target) v.fail("Account not found", 404);
  return payload(record, target, true);
}
async function budget(user, session, field = "writesUsed", maximum = 300) {
  if (!user.showcaseSession) return;
  const row = await Session.findOneAndUpdate(
    { _id: user.showcaseSession, expiresAt: { $gt: new Date() }, [field]: { $lt: maximum } },
    { $inc: { [field]: 1 } },
    { session, new: true },
  );
  if (!row) v.fail("Workspace allowance reached or session expired. Start a new workspace.", 429);
}
async function remove(id) {
  const value = v.objectId(String(id), "sessionId");
  await mongoose.connection.transaction(async (session) => {
    const record = await Session.findOneAndUpdate(
      { _id: value },
      { $set: { expiresAt: new Date(0) } },
      { session, new: true },
    );
    if (!record) return;
    const ids = (await Agency.find({ showcaseSession: value }).select("_id").session(session)).map(
      (row) => row._id,
    );
    // Child writes touch Session through budget(), so deletion conflicts rather than orphaning new rows.
    await Activity.deleteMany({ agency: { $in: ids } }, { session });
    await Audit.deleteMany({ agency: { $in: ids } }, { session });
    await Inquiry.deleteMany({ agency: { $in: ids } }, { session });
    await Listing.deleteMany({ showcaseSession: value }, { session });
    await Agency.deleteMany({ showcaseSession: value }, { session });
    await require("../models/BrowserSession").deleteMany({ showcaseSession: value }, { session });
    await User.deleteMany({ showcaseSession: value }, { session });
    // Retain the expired parent until file cleanup succeeds so worker retries failures safely.
  });
  await require("../lib/uploads").cleanupSession(value);
  await Session.deleteOne({ _id: value, expiresAt: { $lte: new Date() } });
}
async function end(user) {
  const record = await active(user);
  await remove(record._id);
}
async function cleanupExpired(limit = 50) {
  const rows = await Session.find({ expiresAt: { $lte: new Date() } })
    .select("_id")
    .limit(limit);
  let failed = 0;
  for (const row of rows) {
    try {
      await remove(row._id);
    } catch {
      failed++;
    }
  }
  if (failed) console.error(JSON.stringify({ event: "showcase_cleanup_failed", count: failed }));
  return { removed: rows.length - failed, failed };
}
function startCleanupWorker() {
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      await cleanupExpired(process.env.VERCEL === "1" ? 3 : 50);
    } catch {
      console.error(JSON.stringify({ event: "showcase_cleanup_failed" }));
    } finally {
      running = false;
    }
  };
  const timer = setInterval(tick, 60000);
  timer.unref();
  void tick();
  return () => clearInterval(timer);
}
module.exports = {
  create,
  current,
  switchRole,
  end,
  active,
  budget,
  scope,
  sameScope,
  cleanupExpired,
  startCleanupWorker,
  Session,
};
