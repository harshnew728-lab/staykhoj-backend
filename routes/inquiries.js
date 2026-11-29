const express = require("express");
const rateLimit = require("express-rate-limit");
const { Inquiry, Listing } = require("../models");
const { loadUser, allowRoles } = require("../middleware/auth");
const { sendSuccess, fail, asyncHandler, pagination, pageMeta } = require("../utils/helpers");

const router = express.Router();
const inquiryLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => fail(res, 429, "RATE_LIMITED", "Too many inquiries. Try again later.")
});

router.post("/", loadUser, allowRoles("seeker"), inquiryLimit, asyncHandler(async (req, res) => {
  const { listingId, message } = req.body;
  const fields = {};
  if (!listingId) fields.listingId = "Listing ID is required.";
  if (typeof message !== "string" || message.trim().length < 1 || message.trim().length > 500) fields.message = "Message must be 1–500 characters.";
  if (Object.keys(fields).length) return fail(res, 400, "VALIDATION_ERROR", "Please correct the highlighted fields.", fields);
  const listing = await Listing.findById(listingId);
  if (!listing) return fail(res, 404, "NOT_FOUND", "Listing not found.");
  if (listing.status !== "active") return fail(res, 409, "LISTING_NOT_ACTIVE", "This listing is not active.");
  const inquiry = await Inquiry.create({
    listing: listing._id, seeker: req.user._id, owner: listing.owner, message: message.trim()
  });
  await inquiry.populate([
    { path: "listing", select: "title" },
    { path: "seeker", select: "name" },
    { path: "owner", select: "name" }
  ]);
  return sendSuccess(res, inquiry, 201);
}));

router.get("/sent", loadUser, allowRoles("seeker"), asyncHandler(async (req, res) => {
  const { page, limit, skip } = pagination(req.query);
  const filter = { seeker: req.user._id };
  const [items, total] = await Promise.all([
    Inquiry.find(filter).populate("listing", "title").populate("seeker", "name").populate("owner", "name")
      .sort({ createdAt: -1 }).skip(skip).limit(limit),
    Inquiry.countDocuments(filter)
  ]);
  return sendSuccess(res, items, 200, pageMeta(page, limit, total));
}));

router.get("/received", loadUser, allowRoles("owner"), asyncHandler(async (req, res) => {
  const { page, limit, skip } = pagination(req.query);
  const filter = { owner: req.user._id };
  if (req.query.status) {
    if (!["new", "contacted", "closed"].includes(req.query.status)) return fail(res, 400, "VALIDATION_ERROR", "Invalid inquiry status.");
    filter.status = req.query.status;
  }
  const [items, total] = await Promise.all([
    Inquiry.find(filter).populate("listing", "title")
      .populate("seeker", "name email phone").populate("owner", "name")
      .sort({ createdAt: -1 }).skip(skip).limit(limit),
    Inquiry.countDocuments(filter)
  ]);
  return sendSuccess(res, items, 200, pageMeta(page, limit, total));
}));

router.patch("/:id/status", loadUser, allowRoles("owner"), asyncHandler(async (req, res) => {
  if (!["new", "contacted", "closed"].includes(req.body.status)) return fail(res, 400, "VALIDATION_ERROR", "Status must be new, contacted or closed.", { status: "Invalid status." });
  const inquiry = await Inquiry.findById(req.params.id);
  if (!inquiry) return fail(res, 404, "NOT_FOUND", "Inquiry not found.");
  if (String(inquiry.owner) !== String(req.user._id)) return fail(res, 403, "FORBIDDEN", "You do not own this inquiry.");
  inquiry.status = req.body.status;
  await inquiry.save();
  await inquiry.populate([
    { path: "listing", select: "title" },
    { path: "seeker", select: "name email phone" },
    { path: "owner", select: "name" }
  ]);
  return sendSuccess(res, inquiry);
}));

module.exports = router;
