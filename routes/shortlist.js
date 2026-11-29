const express = require("express");
const { Listing, Shortlist } = require("../models");
const { loadUser, allowRoles } = require("../middleware/auth");
const { sendSuccess, fail, asyncHandler, pagination, pageMeta, listingData } = require("../utils/helpers");

const router = express.Router();
router.use(loadUser, allowRoles("seeker"));

router.post("/:listingId", asyncHandler(async (req, res) => {
  const listing = await Listing.findById(req.params.listingId);
  if (!listing) return fail(res, 404, "NOT_FOUND", "Listing not found.");
  if (listing.status !== "active") return fail(res, 409, "LISTING_NOT_ACTIVE", "Only active listings can be shortlisted.");
  if (await Shortlist.exists({ seeker: req.user._id, listing: listing._id })) {
    return fail(res, 409, "ALREADY_SHORTLISTED", "This listing is already shortlisted.");
  }
  await Shortlist.create({ seeker: req.user._id, listing: listing._id });
  return sendSuccess(res, { listingId: listing._id }, 201);
}));

router.get("/", asyncHandler(async (req, res) => {
  const { page, limit, skip } = pagination(req.query);
  const filter = { seeker: req.user._id };
  const [items, total] = await Promise.all([
    Shortlist.find(filter).populate({ path: "listing", match: { status: "active" }, populate: { path: "owner", select: "name" } })
      .sort({ createdAt: -1 }).skip(skip).limit(limit),
    Shortlist.countDocuments(filter)
  ]);
  const data = items.filter(item => item.listing).map(item => ({
    _id: item._id,
    createdAt: item.createdAt,
    listing: listingData(item.listing)
  }));
  return sendSuccess(res, data, 200, pageMeta(page, limit, total));
}));

router.delete("/:listingId", asyncHandler(async (req, res) => {
  await Shortlist.deleteOne({ seeker: req.user._id, listing: req.params.listingId });
  return sendSuccess(res, { removed: true });
}));

module.exports = router;
