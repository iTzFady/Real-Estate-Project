const express = require("express");
const auth = require("../middleware/auth");
const service = require("../services/marketplace");
const uploads = require("../lib/uploads");
const router = express.Router();
router.use(auth);
// Translate unique index conflicts without disclosing index contents or submitted data.
function endpoint(fn) {
  return async (req, res, next) => {
    try {
      await fn(req, res);
    } catch (error) {
      await uploads.cleanup(req.file);
      if (error.code === 11000) {
        error.status = 409;
        error.message = "A record with this reference already exists";
      }
      next(error);
    }
  };
}
router.get(
  "/agencies",
  endpoint(async (req, res) => res.json(await service.agencies(req.user, req.query))),
);
router.post(
  "/agencies",
  endpoint(async (req, res) => res.status(201).json(await service.register(req.user, req.body))),
);
router.patch(
  "/agencies/:agencyId",
  endpoint(async (req, res) =>
    res.json(await service.review(req.params.agencyId, req.user, req.body)),
  ),
);
router.get(
  "/agencies/:agencyId/members",
  endpoint(async (req, res) => res.json(await service.members(req.params.agencyId, req.user))),
);
router.put(
  "/agencies/:agencyId/members",
  endpoint(async (req, res) =>
    res.json(await service.addMember(req.params.agencyId, req.user, req.body)),
  ),
);
router.delete(
  "/agencies/:agencyId/members/:userId",
  endpoint(async (req, res) => {
    await service.removeMember(req.params.agencyId, req.params.userId, req.user);
    res.sendStatus(204);
  }),
);
router.get(
  "/agencies/:agencyId/listings",
  endpoint(async (req, res) =>
    res.json(await service.privateListings(req.params.agencyId, req.user, req.query)),
  ),
);
router.get(
  "/agencies/:agencyId/listings/:listingId",
  endpoint(async (req, res) =>
    res.json(
      await service.privateListings(req.params.agencyId, req.user, req.query, req.params.listingId),
    ),
  ),
);
router.post(
  "/agencies/:agencyId/listings",
  endpoint(async (req, res) =>
    res.status(201).json(await service.createListing(req.params.agencyId, req.user, req.body)),
  ),
);
router.patch(
  "/agencies/:agencyId/listings/:listingId",
  endpoint(async (req, res) =>
    res.json(
      await service.editListing(req.params.agencyId, req.params.listingId, req.user, req.body),
    ),
  ),
);
router.post(
  "/agencies/:agencyId/listings/:listingId/images",
  async (req, res, next) => {
    try {
      await service.access(req.params.agencyId, req.user, { write: true });
      next();
    } catch (error) {
      next(error);
    }
  },
  ...uploads.upload("marketplace", "image"),
  endpoint(async (req, res) => {
    if (!req.file) throw Object.assign(new Error("Property image is required"), { status: 400 });
    res.json(
      await service.editListing(
        req.params.agencyId,
        req.params.listingId,
        req.user,
        req.body,
        req.file.publicPath,
      ),
    );
  }),
);
router.delete(
  "/agencies/:agencyId/listings/:listingId/images/:index",
  endpoint(async (req, res) =>
    res.json(
      await service.removeImage(
        req.params.agencyId,
        req.params.listingId,
        req.params.index,
        req.user,
        req.body,
      ),
    ),
  ),
);
router.get(
  "/listings",
  endpoint(async (req, res) =>
    res.json(await service.publicListings(req.query, undefined, req.user)),
  ),
);
router.get(
  "/listings/:listingId",
  endpoint(async (req, res) =>
    res.json(await service.publicListings(req.query, req.params.listingId, req.user)),
  ),
);
router.post(
  "/listings/:listingId/inquiries",
  endpoint(async (req, res) => {
    const result = await service.inquire(req.params.listingId, req.user, req.body);
    res.status(result.created ? 201 : 200).json(service.customerView(result.record));
  }),
);
router.get(
  "/inquiries",
  endpoint(async (req, res) => res.json(await service.inquiries(null, req.user, req.query))),
);
router.get(
  "/agencies/:agencyId/inquiries",
  endpoint(async (req, res) =>
    res.json(await service.inquiries(req.params.agencyId, req.user, req.query)),
  ),
);
router.get(
  "/agencies/:agencyId/inquiries/:inquiryId/history",
  endpoint(async (req, res) =>
    res.json(
      await service.inquiryHistory(req.params.agencyId, req.params.inquiryId, req.user, req.query),
    ),
  ),
);
router.patch(
  "/agencies/:agencyId/inquiries/:inquiryId",
  endpoint(async (req, res) =>
    res.json(
      await service.editInquiry(req.params.agencyId, req.params.inquiryId, req.user, req.body),
    ),
  ),
);
module.exports = router;
