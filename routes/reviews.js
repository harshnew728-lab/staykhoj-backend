const express = require("express");
const { Review, Listing } = require("../models");
const { loadUser, allowRoles } = require("../middleware/auth");
const { sendSuccess, fail, asyncHandler, updateListingRating } = require("../utils/helpers");

const router = express.Router();
router.use(loadUser);

router.post("/", allowRoles("seeker"), asyncHandler(async (req, res) => {
  const { listingId, rating, comment } = req.body;
  const fields = {};
  if (!listingId) fields.listingId = "Listing ID is required.";
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) fields.rating = "Rating must be an integer from 1 to 5.";
  if (typeof comment !== "string" || comment.trim().length < 1 || comment.trim().length > 500) fields.comment = "Comment must be 1–500 characters.";
  if (Object.keys(fields).length) return fail(res, 400, "VALIDATION_ERROR", "Please correct the highlighted fields.", fields);
  const listing = await Listing.findById(listingId);
  if (!listing) return fail(res, 404, "NOT_FOUND", "Listing not found.");
  if (listing.status !== "active") return fail(res, 409, "LISTING_NOT_ACTIVE", "Only active listings can be reviewed.");
  if (await Review.exists({ listing: listing._id, user: req.user._id })) {
    return fail(res, 409, "ALREADY_REVIEWED", "You have already reviewed this listing.");
  }
  const review = await Review.create({ listing: listing._id, user: req.user._id, rating, comment: comment.trim() });
  await updateListingRating(listing._id);
  await review.populate("user", "name");
  return sendSuccess(res, review, 201);
}));

router.patch("/:id", allowRoles("seeker"), asyncHandler(async (req, res) => {
  const review = await Review.findById(req.params.id);
  if (!review) return fail(res, 404, "NOT_FOUND", "Review not found.");
  if (String(review.user) !== String(req.user._id)) return fail(res, 403, "FORBIDDEN", "You can only edit your own review.");
  if (req.body.rating !== undefined) {
    if (!Number.isInteger(req.body.rating) || req.body.rating < 1 || req.body.rating > 5) return fail(res, 400, "VALIDATION_ERROR", "Rating must be an integer from 1 to 5.", { rating: "Invalid rating." });
    review.rating = req.body.rating;
  }
  if (req.body.comment !== undefined) {
    if (typeof req.body.comment !== "string" || req.body.comment.trim().length < 1 || req.body.comment.trim().length > 500) return fail(res, 400, "VALIDATION_ERROR", "Comment must be 1–500 characters.", { comment: "Invalid comment." });
    review.comment = req.body.comment.trim();
  }
  await review.save();
  await updateListingRating(review.listing);
  await review.populate("user", "name");
  return sendSuccess(res, review);
}));

router.delete("/:id", asyncHandler(async (req, res) => {
  const review = await Review.findById(req.params.id);
  if (!review) return fail(res, 404, "NOT_FOUND", "Review not found.");
  if (req.user.role !== "admin" && String(review.user) !== String(req.user._id)) {
    return fail(res, 403, "FORBIDDEN", "You can only delete your own review.");
  }
  await review.deleteOne();
  await updateListingRating(review.listing);
  return sendSuccess(res, { deleted: true });
}));

module.exports = router;
