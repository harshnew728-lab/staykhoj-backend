const express = require("express");
const { User, Listing, Review } = require("../models");
const { loadUser, allowRoles } = require("../middleware/auth");
const { sendSuccess, fail, asyncHandler, pagination, pageMeta, publicUser, listingData, validId } = require("../utils/helpers");

const router = express.Router();
router.use(loadUser, allowRoles("admin"));

router.get("/overview", asyncHandler(async (req, res) => {
  const [totalUsers, owners, seekers, totalListings, activeListings, pendingListings] = await Promise.all([
    User.countDocuments(), User.countDocuments({ role: "owner" }), User.countDocuments({ role: "seeker" }),
    Listing.countDocuments(), Listing.countDocuments({ status: "active" }), Listing.countDocuments({ status: "pending" })
  ]);
  return sendSuccess(res, { totalUsers, owners, seekers, totalListings, activeListings, pendingListings });
}));

// Keep this route before /listings/:id/review.
router.get("/listings/pending", asyncHandler(async (req, res) => {
  const { page, limit, skip } = pagination(req.query);
  const filter = { status: "pending" };
  const [items, total] = await Promise.all([
    Listing.find(filter).populate("owner", "name phone").sort({ createdAt: 1 }).skip(skip).limit(limit),
    Listing.countDocuments(filter)
  ]);
  return sendSuccess(res, items.map(item => listingData(item, { full: true, authenticated: true, showRejection: true })), 200, pageMeta(page, limit, total));
}));

router.get("/listings", asyncHandler(async (req, res) => {
  const { page, limit, skip } = pagination(req.query);
  const filter = {};
  if (req.query.status) {
    if (!["active", "rejected", "pending"].includes(req.query.status)) return fail(res, 400, "VALIDATION_ERROR", "Invalid listing status.");
    filter.status = req.query.status;
  }
  const [items, total] = await Promise.all([
    Listing.find(filter).populate("owner", "name phone").sort({ createdAt: -1 }).skip(skip).limit(limit),
    Listing.countDocuments(filter)
  ]);
  return sendSuccess(res, items.map(item => listingData(item, { full: true, authenticated: true, showRejection: true })), 200, pageMeta(page, limit, total));
}));

router.patch("/listings/:id/review", asyncHandler(async (req, res) => {
  if (!validId(req.params.id)) return fail(res, 400, "VALIDATION_ERROR", "Invalid listing ID.");
  const { decision, reason } = req.body;
  if (!["approve", "reject"].includes(decision)) return fail(res, 400, "VALIDATION_ERROR", "Decision must be approve or reject.", { decision: "Invalid decision." });
  if (decision === "reject" && (!reason || !String(reason).trim())) return fail(res, 400, "VALIDATION_ERROR", "A rejection reason is required.", { reason: "Reason is required." });
  const listing = await Listing.findById(req.params.id).populate("owner", "name phone");
  if (!listing) return fail(res, 404, "NOT_FOUND", "Listing not found.");
  listing.status = decision === "approve" ? "active" : "rejected";
  listing.rejectionReason = decision === "reject" ? String(reason).trim() : null;
  await listing.save();
  return sendSuccess(res, listingData(listing, { full: true, authenticated: true, showRejection: true }));
}));

router.get("/users", asyncHandler(async (req, res) => {
  const { page, limit, skip } = pagination(req.query);
  const filter = {};
  if (req.query.role) {
    if (!["seeker", "owner", "admin"].includes(req.query.role)) return fail(res, 400, "VALIDATION_ERROR", "Invalid user role.");
    filter.role = req.query.role;
  }
  if (req.query.isActive !== undefined) {
    if (!["true", "false"].includes(req.query.isActive)) return fail(res, 400, "VALIDATION_ERROR", "isActive must be true or false.");
    filter.isActive = req.query.isActive === "true";
  }
  const [items, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter)
  ]);
  return sendSuccess(res, items.map(publicUser), 200, pageMeta(page, limit, total));
}));

router.patch("/users/:id/status", asyncHandler(async (req, res) => {
  if (!validId(req.params.id)) return fail(res, 400, "VALIDATION_ERROR", "Invalid user ID.");
  if (typeof req.body.isActive !== "boolean") return fail(res, 400, "VALIDATION_ERROR", "isActive must be true or false.", { isActive: "A boolean is required." });
  if (String(req.params.id) === String(req.user._id)) return fail(res, 403, "FORBIDDEN", "An admin cannot deactivate their own account.");
  const user = await User.findById(req.params.id);
  if (!user) return fail(res, 404, "NOT_FOUND", "User not found.");
  user.isActive = req.body.isActive;
  await user.save();
  return sendSuccess(res, publicUser(user));
}));

module.exports = router;
