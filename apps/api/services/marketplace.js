const mongoose = require("mongoose");
const Agency = require("../models/marketplace/Agency");
const Listing = require("../models/marketplace/Listing");
const Inquiry = require("../models/marketplace/Inquiry");
const User = require("../models/User");
const InquiryActivity = require("../models/marketplace/InquiryActivity");
const AuditEvent = require("../models/marketplace/AuditEvent");
const showcase = require("./showcase");
const v = require("../lib/marketplaceValidation");

function verified(user) {
  if (process.env.NODE_ENV === "production" && !user.emailVerifiedAt)
    v.fail("Verify your email from Account security before continuing", 403);
}
const canReview = (user) =>
  user.role === "admin" || !!(user.showcaseSession && user.showcaseReviewer);
const same = (a, b) => String(a) === String(b);
const member = (agency, user) => agency.members.find((m) => same(m.user, user._id));
const agencyView = (agency) => ({
  _id: agency._id,
  name: agency.name,
  country: agency.country,
  status: agency.status,
});
async function access(agencyId, user, { session = null, owner = false, write = false } = {}) {
  const agency = await Agency.findById(v.objectId(agencyId, "agencyId")).session(session);
  if (!agency || !showcase.sameScope(agency, user) || !member(agency, user))
    v.fail("Agency access denied", 403);
  if (owner && !same(agency.owner, user._id)) v.fail("Agency owner access required", 403);
  if (write && agency.status === "suspended") v.fail("Agency is suspended", 403);
  return agency;
}
async function withAgency(agencyId, user, fn, owner = false, action = "agency.updated") {
  verified(user);
  return mongoose.connection.transaction(async (session) => {
    const agency = await access(agencyId, user, { session, owner, write: true });
    await showcase.budget(user, session);
    // Common write serializes permission revocation, suspension and all tenant mutations.
    await Agency.updateOne({ _id: agency._id }, { $inc: { __v: 1 } }, { session });
    const result = await fn(agency, session);
    await AuditEvent.create(
      [
        {
          agency: agency._id,
          actor: user._id,
          action,
          resource: result?._id,
          version: result?.version,
          status: result?.status,
        },
      ],
      { session },
    );
    return result;
  });
}
async function register(user, body) {
  verified(user);
  v.fields(body, ["name", "country"]);
  const data = { name: v.text(body.name, "name", 160), country: v.country(body.country) };
  if (user.showcaseSession && !["EG", "DE"].includes(data.country))
    v.fail("Guest workspaces support Egypt and Germany");
  try {
    return await mongoose.connection.transaction(async (session) => {
      await showcase.budget(user, session);
      const [agency] = await Agency.create(
        [
          {
            ...data,
            showcaseSession: showcase.scope(user),
            owner: user._id,
            members: [{ user: user._id, role: "owner" }],
          },
        ],
        { session },
      );
      await AuditEvent.create(
        [
          {
            agency: agency._id,
            actor: user._id,
            action: "agency.registered",
            status: agency.status,
          },
        ],
        { session },
      );
      return agency;
    });
  } catch (error) {
    if (error.code === 11000) v.fail("An owned agency already exists for this account", 409);
    throw error;
  }
}
async function agencies(user, query) {
  if (query.review !== undefined) {
    if (!canReview(user)) v.fail("Platform administrator required", 403);
    v.choice(query.review, "review", ["pending"]);
    const rows = await Agency.find({ status: "pending", showcaseSession: showcase.scope(user) })
      .sort({ createdAt: 1 })
      .limit(100)
      .maxTimeMS(5000);
    return { data: rows.map((agency) => ({ agency: agencyView(agency), role: "reviewer" })) };
  }
  const rows = await Agency.find({
    "members.user": user._id,
    showcaseSession: showcase.scope(user),
  })
    .sort({ createdAt: 1 })
    .limit(100)
    .maxTimeMS(5000);
  return {
    data: rows.map((agency) => ({ agency: agencyView(agency), role: member(agency, user).role })),
  };
}
async function review(agencyId, user, body) {
  verified(user);
  if (!canReview(user)) v.fail("Platform administrator required", 403);
  v.fields(body, ["status"]);
  const status = v.choice(body.status, "status", ["active", "suspended"]);
  return mongoose.connection.transaction(async (session) => {
    await showcase.budget(user, session);
    const agency = await Agency.findOneAndUpdate(
      { _id: v.objectId(agencyId), showcaseSession: showcase.scope(user) },
      {
        $set: { status, reviewedBy: user._id, reviewedAt: new Date() },
        $inc: { __v: 1 },
      },
      { new: true, session },
    );
    if (!agency) v.fail("Agency not found", 404);
    if (user.showcaseSession && !["EG", "DE"].includes(agency.country))
      v.fail("This workspace supports agency review in Egypt and Germany", 403);
    await AuditEvent.create(
      [{ agency: agency._id, actor: user._id, action: "agency.reviewed", status }],
      { session },
    );
    return agencyView(agency);
  });
}
async function members(agencyId, user) {
  const agency = await access(agencyId, user, { owner: true });
  await agency.populate("members.user", "name email");
  return {
    data: agency.members.filter((m) => m.user).map((m) => ({ user: m.user, role: m.role })),
  };
}
async function addMember(agencyId, user, body) {
  v.fields(body, ["email", "role"]);
  v.choice(body.role, "role", ["agent"]);
  const email = v.text(body.email, "email", 254).toLowerCase();
  return withAgency(
    agencyId,
    user,
    async (agency, session) => {
      const target = await User.findOne({ email, showcaseSession: showcase.scope(user) }).session(
        session,
      );
      if (!target) v.fail("Registered account not found", 404);
      if (!agency.members.some((m) => same(m.user, target._id))) {
        if (agency.members.length >= 100) v.fail("Agency staff limit reached", 409);
        agency.members.push({ user: target._id, role: "agent" });
        await Agency.updateOne(
          { _id: agency._id },
          { $set: { members: agency.members } },
          { session },
        );
      }
      return {
        user: { _id: target._id, name: target.name, email: target.email },
        role: same(target._id, agency.owner) ? "owner" : "agent",
      };
    },
    true,
    "member.added",
  );
}
async function removeMember(agencyId, userId, user) {
  const target = v.objectId(userId, "userId");
  return withAgency(
    agencyId,
    user,
    async (agency, session) => {
      if (same(agency.owner, target)) v.fail("Cannot remove agency owner", 409);
      await Agency.updateOne(
        { _id: agency._id },
        { $pull: { members: { user: target } } },
        { session },
      );
      // Revoked staff no longer own an active assignment. Contacts stay in tenant inbox.
      await Inquiry.updateMany(
        { agency: agency._id, assignee: target },
        { $set: { assignee: null }, $inc: { version: 1 } },
        { session },
      );
    },
    true,
    "member.removed",
  );
}
async function paginate(Model, filter, query, projection = null, populate = null) {
  const { page, limit, skip } = v.pagination(query);
  let items = Model.find(filter)
    .sort({ updatedAt: -1, _id: -1 })
    .skip(skip)
    .limit(limit)
    .maxTimeMS(5000);
  if (projection) items = items.select(projection);
  if (populate) items = items.populate(populate);
  const [data, total] = await Promise.all([
    items.lean(),
    Model.countDocuments(filter).maxTimeMS(5000),
  ]);
  return { data, meta: { page, limit, total, pages: Math.ceil(total / limit) } };
}
async function createListing(agencyId, user, body) {
  v.fields(body, v.editable);
  const values = v.listing(body);
  return withAgency(
    agencyId,
    user,
    async (agency, session) => {
      if (values.country !== agency.country)
        v.fail("Listing country must match the agency country");
      await showcase.budget(user, session, "listingsUsed", 10);
      const [record] = await Listing.create(
        [{ ...values, agency: agency._id, showcaseSession: showcase.scope(user) }],
        { session },
      );
      return record;
    },
    false,
    "listing.created",
  );
}
async function listingRecord(agency, id, session) {
  const row = await Listing.findOne({
    _id: v.objectId(id, "listingId"),
    agency: agency._id,
  }).session(session);
  if (!row) v.fail("Listing not found", 404);
  return row;
}
async function privateListings(agencyId, user, query, id) {
  const agency = await access(agencyId, user);
  if (id) return listingRecord(agency, id, null);
  return paginate(
    Listing,
    { agency: agency._id },
    query,
    "-description -address -marketingAuthorized",
  );
}
const listingTransitions = {
  draft: ["published"],
  published: ["withdrawn", "closed"],
  withdrawn: ["draft"],
  closed: [],
};
async function editListing(agencyId, id, user, body, image) {
  v.fields(body, image ? ["version"] : [...v.editable, "status", "version", "marketingAuthorized"]);
  const expected = v.version(body.version);
  return withAgency(
    agencyId,
    user,
    async (agency, session) => {
      const row = await listingRecord(agency, id, session);
      if (row.version !== expected) v.fail("Listing changed. Reload before saving", 409);
      if (row.status === "closed") v.fail("Closed listings cannot be edited", 409);
      if (image) {
        await showcase.budget(user, session, "imagesUsed", 20);
        if (row.images.length >= 10) v.fail("At most 10 listing images are allowed", 409);
        row.images.push(image);
      } else {
        const values = v.listing(body, row.toObject());
        if (values.country !== agency.country)
          v.fail("Listing country must match the agency country");
        row.set(values);
        if (values.offerType === "sale") row.rentPeriod = undefined;
        if (body.marketingAuthorized !== undefined) {
          if (typeof body.marketingAuthorized !== "boolean")
            v.fail("marketingAuthorized must be boolean");
          row.marketingAuthorized = body.marketingAuthorized;
        }
        if (body.status !== undefined) {
          v.choice(body.status, "status", Object.keys(listingTransitions));
          if (body.status !== row.status && !listingTransitions[row.status].includes(body.status))
            v.fail("Invalid listing status transition", 409);
          row.status = body.status;
        }
      }
      if (row.status === "published") {
        if (user.showcaseSession && !["EG", "DE"].includes(row.country))
          v.fail("This workspace supports publishing in Egypt and Germany", 403);
        if (
          process.env.NODE_ENV === "production" &&
          !(process.env.MARKETPLACE_COUNTRIES || "").split(",").includes(row.country)
        )
          v.fail("This country is not enabled for publishing", 403);
        if (agency.status !== "active") v.fail("Agency must be approved before publishing", 403);
        if (!row.marketingAuthorized) v.fail("Confirm authority to market this property");
        if (!row.images.length) v.fail("Upload at least one property image before publishing");
        if (!row.publishedAt) row.publishedAt = new Date();
      }
      row.version += 1;
      await row.save({ session });
      return row;
    },
    false,
    image ? "listing.image_added" : "listing.updated",
  );
}
async function removeImage(agencyId, id, index, user, body) {
  v.fields(body, ["version"]);
  const expected = v.version(body.version);
  if (typeof index !== "string" || !/^[0-9]$/.test(index)) v.fail("Invalid image index");
  return withAgency(
    agencyId,
    user,
    async (agency, session) => {
      const row = await listingRecord(agency, id, session);
      if (row.version !== expected) v.fail("Listing changed. Reload before saving", 409);
      if (row.status === "closed") v.fail("Closed listings cannot be edited", 409);
      if (Number(index) >= row.images.length) v.fail("Invalid image index");
      if (row.status === "published" && row.images.length <= 1)
        v.fail("Withdraw the listing before removing its last image", 409);
      row.images.splice(Number(index), 1);
      row.version += 1;
      await row.save({ session });
      return row;
    },
    false,
    "listing.image_removed",
  );
}

function publicFilter(query, id, user) {
  const filter = { status: "published" };
  if (process.env.NODE_ENV === "production")
    filter.country = { $in: (process.env.MARKETPLACE_COUNTRIES || "").split(",") };
  if (id) filter._id = new mongoose.Types.ObjectId(v.objectId(id, "listingId"));
  if (query.country !== undefined) {
    const code = v.country(query.country);
    filter.country =
      process.env.NODE_ENV === "production" &&
      !(process.env.MARKETPLACE_COUNTRIES || "").split(",").includes(code)
        ? { $in: [] }
        : code;
  }
  if (query.currency !== undefined) filter.currency = v.currency(query.currency);
  if (query.city !== undefined) filter.city = v.text(query.city, "city", 120);
  if (query.offerType !== undefined)
    filter.offerType = v.choice(query.offerType, "offerType", ["sale", "rent"]);
  if (query.q !== undefined)
    filter.title = {
      $regex: v.text(query.q, "q", 100).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      $options: "i",
    };
  if (user?.showcaseSession) {
    const selected =
      typeof filter.country === "string" ? [filter.country] : filter.country?.$in || ["EG", "DE"];
    filter.country = { $in: selected.filter((code) => ["EG", "DE"].includes(code)) };
  }
  return filter;
}
async function publicListings(query, id, user) {
  const { page, limit, skip } = v.pagination(query);
  const pipeline = [
    { $match: publicFilter(query, id, user) },
    {
      $lookup: {
        from: Agency.collection.name,
        localField: "agency",
        foreignField: "_id",
        as: "agency",
        pipeline: [
          { $match: { status: "active", showcaseSession: showcase.scope(user) } },
          { $project: { name: 1, country: 1 } },
        ],
      },
    },
    { $unwind: "$agency" },
    { $sort: { createdAt: -1, _id: -1 } },
    {
      $project: { marketingAuthorized: 0, __v: 0, ...(!id ? { description: 0, address: 0 } : {}) },
    },
    { $facet: { data: [{ $skip: skip }, { $limit: limit }], count: [{ $count: "total" }] } },
  ];
  const [result] = await Listing.aggregate(pipeline).option({ maxTimeMS: 5000 });
  if (id) {
    if (!result.data.length) v.fail("Listing not found", 404);
    return result.data[0];
  }
  const total = result.count[0]?.total || 0;
  return { data: result.data, meta: { page, limit, total, pages: Math.ceil(total / limit) } };
}
async function inquire(id, user, body) {
  verified(user);
  v.fields(body, ["message"]);
  const message = v.text(body.message, "message", 2000);
  return mongoose.connection.transaction(async (session) => {
    const listing = await Listing.findById(v.objectId(id, "listingId")).session(session);
    if (!listing || listing.status !== "published") v.fail("Listing not found", 404);
    if (user.showcaseSession && !["EG", "DE"].includes(listing.country))
      v.fail("Listing not found", 404);
    if (
      process.env.NODE_ENV === "production" &&
      !(process.env.MARKETPLACE_COUNTRIES || "").split(",").includes(listing.country)
    )
      v.fail("Listing not found", 404);
    const agency = await Agency.findById(listing.agency).session(session);
    if (!agency || !showcase.sameScope(agency, user) || agency.status !== "active")
      v.fail("Listing not found", 404);
    if (member(agency, user)) v.fail("Agency staff cannot inquire on their own listings", 403);
    await showcase.budget(user, session);
    await Agency.updateOne({ _id: agency._id }, { $inc: { __v: 1 } }, { session });
    // Conflict with a concurrent withdrawal/close so a lead cannot be created for unavailable inventory.
    await Listing.updateOne({ _id: listing._id }, { $inc: { __v: 1 } }, { session });
    const existing = await Inquiry.findOne({ customer: user._id, listing: listing._id }).session(
      session,
    );
    if (existing) return { record: existing, created: false };
    const recent = await Inquiry.countDocuments({
      customer: user._id,
      createdAt: { $gte: new Date(Date.now() - 86400000) },
    }).session(session);
    if (recent >= 30) v.fail("Daily inquiry limit reached", 429);
    // All inquiries for this customer serialize on their account too (cross-agency spam bound).
    await User.updateOne({ _id: user._id }, { $inc: { __v: 1 } }, { session });
    const [record] = await Inquiry.create(
      [{ agency: agency._id, listing: listing._id, customer: user._id, message }],
      { session },
    );
    await AuditEvent.create(
      [
        {
          agency: agency._id,
          actor: user._id,
          action: "inquiry.created",
          resource: record._id,
          version: 0,
          status: "new",
        },
      ],
      { session },
    );
    return { record, created: true };
  });
}
function customerView(inquiry) {
  const row = inquiry.toObject ? inquiry.toObject() : inquiry;
  const { history, assignee, followUpAt, __v, ...safe } = row;
  return safe;
}
async function inquiries(agencyId, user, query) {
  if (agencyId) {
    const agency = await access(agencyId, user);
    return paginate(Inquiry, { agency: agency._id }, query, { history: { $slice: -5 } }, [
      { path: "customer", select: "name email" },
      { path: "listing", select: "title reference currency price offerType" },
      { path: "assignee", select: "name email" },
    ]);
  }
  const result = await paginate(
    Inquiry,
    { customer: user._id },
    query,
    "-history -assignee -followUpAt -__v",
    [{ path: "listing", select: "title reference currency price offerType" }],
  );
  return result;
}
const leadTransitions = {
  new: ["contacted", "lost"],
  contacted: ["viewing", "won", "lost"],
  viewing: ["contacted", "won", "lost"],
  won: [],
  lost: [],
};
async function editInquiry(agencyId, id, user, body) {
  v.fields(body, ["version", "status", "assignee", "note", "viewingAt", "followUpAt"]);
  const expected = v.version(body.version);
  return withAgency(
    agencyId,
    user,
    async (agency, session) => {
      const row = await Inquiry.findOne({
        _id: v.objectId(id, "inquiryId"),
        agency: agency._id,
      }).session(session);
      if (!row) v.fail("Inquiry not found", 404);
      if (row.version !== expected) v.fail("Inquiry changed. Reload before saving", 409);
      if (["won", "lost"].includes(row.status)) v.fail("Closed inquiries cannot be edited", 409);
      if (body.assignee !== undefined) {
        const assignee = body.assignee === null ? null : v.objectId(body.assignee, "assignee");
        if (assignee && !agency.members.some((m) => same(m.user, assignee)))
          v.fail("Assignee must be a current agency member");
        row.assignee = assignee;
      }
      if (body.status !== undefined) {
        v.choice(body.status, "status", Object.keys(leadTransitions));
        if (body.status !== row.status && !leadTransitions[row.status].includes(body.status))
          v.fail("Invalid inquiry status transition", 409);
        row.status = body.status;
      }
      for (const key of ["viewingAt", "followUpAt"])
        if (body[key] !== undefined)
          row[key] = body[key] === null ? undefined : v.date(body[key], key);
      if (row.status === "viewing" && !row.viewingAt) v.fail("A viewing timestamp is required");

      const note = body.note === undefined ? undefined : v.text(body.note, "note", 2000);
      if (!row.activityMigrated) {
        if (row.history.length)
          await InquiryActivity.insertMany(
            row.history.map((entry) => ({
              ...entry.toObject(),
              agency: agency._id,
              inquiry: row._id,
            })),
            { session },
          );
        row.activityMigrated = true;
      }
      const activity = {
        actor: user._id,
        at: new Date(),
        status: row.status,
        note,
        assignee: row.assignee,
        viewingAt: row.viewingAt,
        followUpAt: row.followUpAt,
      };
      await InquiryActivity.create([{ ...activity, agency: agency._id, inquiry: row._id }], {
        session,
      });
      row.history.push(activity);
      if (row.history.length > 20) row.history = row.history.slice(-20);
      row.version += 1;
      await row.save({ session });
      return row;
    },
    false,
    "inquiry.updated",
  );
}
async function inquiryHistory(agencyId, id, user, query) {
  const agency = await access(agencyId, user);
  const inquiry = await Inquiry.findOne({ _id: v.objectId(id, "inquiryId"), agency: agency._id });
  if (!inquiry) v.fail("Inquiry not found", 404);
  const { page, limit, skip } = v.pagination(query);
  if (!inquiry.activityMigrated) {
    const history = inquiry.history.toObject().sort((a, b) => new Date(b.at) - new Date(a.at));
    return {
      data: history.slice(skip, skip + limit),
      meta: { page, limit, total: history.length, pages: Math.ceil(history.length / limit) },
    };
  }
  const filter = { agency: agency._id, inquiry: inquiry._id };
  const [data, total] = await Promise.all([
    InquiryActivity.find(filter)
      .sort({ at: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .maxTimeMS(5000)
      .lean(),
    InquiryActivity.countDocuments(filter).maxTimeMS(5000),
  ]);
  return { data, meta: { page, limit, total, pages: Math.ceil(total / limit) } };
}

module.exports = {
  inquiryHistory,
  removeImage,
  Agency,
  Listing,
  Inquiry,
  access,
  register,
  agencies,
  review,
  members,
  addMember,
  removeMember,
  createListing,
  privateListings,
  editListing,
  publicListings,
  inquire,
  customerView,
  inquiries,
  editInquiry,
};
