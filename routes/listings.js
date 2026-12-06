const express = require("express");
const { Listing, Review } = require("../models");
const { loadUser, optionalAuth, allowRoles } = require("../middleware/auth");
const upload = require("../middleware/upload");
const cloudinary = require("../config/cloudinary");
const uploadToCloudinary = require("../utils/uploadToCloudinary");
const deleteFromCloudinary = require("../utils/deleteFromCloudinary");
const {
  sendSuccess, fail, asyncHandler, pagination, pageMeta, validId,
  parseAmenities, normalizeArray, listingData, deleteListingChildren, rejectMongoOperators
} = require("../utils/helpers");

const router = express.Router();

function searchFilters(query) {
  if (rejectMongoOperators(query)) return { error: true };
  const filter = { status: "active" };
  if (query.minRent !== undefined) {
    const value = Number(query.minRent);
    if (!Number.isFinite(value) || value < 0) return { error: true };
    filter.rent = { ...filter.rent, $gte: value };
  }
  if (query.maxRent !== undefined) {
    const value = Number(query.maxRent);
    if (!Number.isFinite(value) || value < 0) return { error: true };
    filter.rent = { ...filter.rent, $lte: value };
  }
  if (filter.rent && filter.rent.$gte !== undefined && filter.rent.$lte !== undefined &&
      filter.rent.$gte > filter.rent.$lte) return { error: true };
  if (query.sharingType) {
    if (!["single", "double", "triple"].includes(query.sharingType)) return { error: true };
    filter.sharingType = query.sharingType;
  }
  if (query.genderPreference) {
    if (!["boys", "girls", "any"].includes(query.genderPreference)) return { error: true };
    filter.genderPreference = query.genderPreference === "any" ? "any" :
      { $in: [query.genderPreference, "any"] };
  }
  if (query.food) {
    if (!["with meals", "without meals", "kitchen"].includes(query.food)) return { error: true };
    filter.food = query.food;
  }
  if (query.amenities) filter.amenities = { $all: String(query.amenities).split(",").map(x => x.trim()).filter(Boolean) };
  return { filter };
}

function sortOptions(sort, near = false) {
  if (sort === "distance" && !near) return null;
  if (sort === "rent_desc") return { rent: -1 };
  if (sort === "rating") return { avgRating: -1, reviewCount: -1 };
  if (sort === "distance" && near) return { distance: 1 };
  if (sort === "rent_asc" || !sort) return { rent: 1 };
  return null;
}

// async function parseListingBody(req, isUpdate = false) {
//   const body = req.body;
//   const fields = {};
//   const required = ["title", "rent", "sharingType", "genderPreference", "food", "address", "lat", "lng"];
//   for (const key of required) {
//     if (body[key] === undefined || body[key] === "") fields[key] = `${key} is required.`;
//   }
//   if (body.title && (body.title.length < 3 || body.title.length > 100)) fields.title = "Title must be 3–100 characters.";
//   if (body.description && body.description.length > 2000) fields.description = "Description must be at most 2000 characters.";
//   if (body.rent !== undefined && (!Number.isInteger(Number(body.rent)) || Number(body.rent) <= 0)) fields.rent = "Rent must be a positive whole number.";
//   if (body.deposit !== undefined && (!Number.isInteger(Number(body.deposit)) || Number(body.deposit) < 0)) fields.deposit = "Deposit must be zero or a positive whole number.";
//   if (!["single", "double", "triple"].includes(body.sharingType)) fields.sharingType = "Invalid sharing type.";
//   if (!["boys", "girls", "any"].includes(body.genderPreference)) fields.genderPreference = "Invalid gender preference.";
//   if (!["with meals", "without meals", "kitchen"].includes(body.food)) fields.food = "Invalid food option.";
//   const lat = Number(body.lat), lng = Number(body.lng);
//   if (!Number.isFinite(lat) || lat < -90 || lat > 90) fields.lat = "Latitude must be between -90 and 90.";
//   if (!Number.isFinite(lng) || lng < -180 || lng > 180) fields.lng = "Longitude must be between -180 and 180.";

//   const newImages = (req.files || []).map(file => `/uploads/${file.filename}`);
//   const keepImages = isUpdate ? normalizeArray(body.keepImages) : [];
//   if (keepImages.length + newImages.length > 6) fields.images = "A listing can have at most 6 images.";
//   if (Object.keys(fields).length) {
//     const error = new Error("Please correct the listing fields.");
//     error.name = "ValidationError";
//     error.fields = fields;
//     throw error;
//   }

//   return {
//     title: body.title.trim(),
//     description: body.description || "",
//     rent: Number(body.rent),
//     deposit: body.deposit === undefined || body.deposit === "" ? 0 : Number(body.deposit),
//     sharingType: body.sharingType,
//     genderPreference: body.genderPreference,
//     food: body.food,
//     amenities: parseAmenities(body.amenities),
//     images: [...keepImages, ...newImages],
//     address: body.address.trim(),
//     location: { type: "Point", coordinates: [lng, lat] }
//   };
// }

// Search endpoints are deliberately placed before /:id.


async function parseListingBody(req, isUpdate = false, existingImages = []) {
  const body = req.body;
  const fields = {};

  const required = [
    "title", "rent", "sharingType", "genderPreference",
    "food", "address", "lat", "lng"
  ];

  for (const key of required) {
    if (body[key] === undefined || body[key] === "") {
      fields[key] = `${key} is required.`;
    }
  }

  if (body.title && (body.title.length < 3 || body.title.length > 100)) {
    fields.title = "Title must be 3–100 characters.";
  }

  if (body.description && body.description.length > 2000) {
    fields.description = "Description must be at most 2000 characters.";
  }

  if (body.rent !== undefined &&
      (!Number.isInteger(Number(body.rent)) || Number(body.rent) <= 0)) {
    fields.rent = "Rent must be a positive whole number.";
  }

  if (body.deposit !== undefined &&
      (!Number.isInteger(Number(body.deposit)) || Number(body.deposit) < 0)) {
    fields.deposit = "Deposit must be zero or a positive whole number.";
  }

  if (!["single", "double", "triple"].includes(body.sharingType)) {
    fields.sharingType = "Invalid sharing type.";
  }

  if (!["boys", "girls", "any"].includes(body.genderPreference)) {
    fields.genderPreference = "Invalid gender preference.";
  }

  if (!["with meals", "without meals", "kitchen"].includes(body.food)) {
    fields.food = "Invalid food option.";
  }

  const lat = Number(body.lat);
  const lng = Number(body.lng);

  if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
    fields.lat = "Latitude must be between -90 and 90.";
  }

  if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
    fields.lng = "Longitude must be between -180 and 180.";
  }

  const keepUrls = isUpdate ? normalizeArray(body.keepImages) : [];

  if (keepUrls.length + (req.files || []).length > 6) {
    fields.images = "A listing can have at most 6 images.";
  }

  if (Object.keys(fields).length) {
    const error = new Error("Please correct the listing fields.");
    error.name = "ValidationError";
    error.fields = fields;
    throw error;
  }

  // Keep existing images selected by the owner.
  const keptImages = isUpdate
    ? existingImages.filter(image => keepUrls.includes(image.url))
    : [];

  // Upload new images to Cloudinary.
  const uploadedImages = [];

  try {
    for (const file of req.files || []) {
      const image = await uploadToCloudinary(file);
      uploadedImages.push(image);
    }
  } catch (error) {
    // Clean up images already uploaded if another upload fails.
    await Promise.all(
      uploadedImages.map(image =>
        cloudinary.uploader.destroy(image.publicId)
      )
    );

    throw error;
  }

  return {
    title: body.title.trim(),
    description: body.description || "",
    rent: Number(body.rent),
    deposit: body.deposit === undefined || body.deposit === ""
      ? 0
      : Number(body.deposit),
    sharingType: body.sharingType,
    genderPreference: body.genderPreference,
    food: body.food,
    amenities: parseAmenities(body.amenities),
    images: [...keptImages, ...uploadedImages],
    address: body.address.trim(),
    location: {
      type: "Point",
      coordinates: [lng, lat]
    }
  };
}


router.get("/mine", loadUser, allowRoles("owner"), asyncHandler(async (req, res) => {
  const { page, limit, skip } = pagination(req.query);
  const filter = { owner: req.user._id };
  if (req.query.status) {
    if (!["pending", "active", "rejected"].includes(req.query.status)) {
      return fail(res, 400, "VALIDATION_ERROR", "Invalid listing status.");
    }
    filter.status = req.query.status;
  }
  const [items, total] = await Promise.all([
    Listing.find(filter).populate("owner", "name phone").sort({ createdAt: -1 }).skip(skip).limit(limit),
    Listing.countDocuments(filter)
  ]);
  return sendSuccess(res, items.map(item => listingData(item, { full: true, authenticated: true, showRejection: true })), 200, pageMeta(page, limit, total));
}));

router.get("/near", optionalAuth, asyncHandler(async (req, res) => {
  const lat = Number(req.query.lat), lng = Number(req.query.lng);
  const radius = req.query.radius === undefined ? 3 : Number(req.query.radius);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180 ||
      !Number.isFinite(radius) || radius < 0.5 || radius > 25) {
    return fail(res, 400, "VALIDATION_ERROR", "Valid lat, lng and radius (0.5–25 km) are required.");
  }
  const built = searchFilters(req.query);
  if (built.error) return fail(res, 400, "VALIDATION_ERROR", "Invalid search filters.");
  const sort = sortOptions(req.query.sort || "distance", true);
  if (!sort) return fail(res, 400, "VALIDATION_ERROR", "Invalid sort option.");
  const { page, limit, skip } = pagination(req.query);
  const pipeline = [
    { $geoNear: {
      near: { type: "Point", coordinates: [lng, lat] },
      distanceField: "distanceMeters",
      maxDistance: radius * 1000,
      spherical: true,
      query: built.filter
    }},
    { $sort: { distanceMeters: 1 } },
    { $facet: {
      items: [{ $skip: skip }, { $limit: limit }, { $lookup: { from: "users", localField: "owner", foreignField: "_id", as: "owner" } },
        { $unwind: "$owner" }],
      count: [{ $count: "total" }]
    }}
  ];
  const [result] = await Listing.aggregate(pipeline);
  const total = result.count[0]?.total || 0;
  const data = result.items.map(item => listingData(item, { distanceKm: item.distanceMeters / 1000 }));
  return sendSuccess(res, data, 200, pageMeta(page, limit, total));
}));

router.get("/", optionalAuth, asyncHandler(async (req, res) => {
  const built = searchFilters(req.query);
  if (built.error) return fail(res, 400, "VALIDATION_ERROR", "Invalid search filters.");
  const sort = sortOptions(req.query.sort || "rent_asc", false);
  if (!sort) return fail(res, 400, "VALIDATION_ERROR", "Invalid sort option.");
  const { page, limit, skip } = pagination(req.query);
  const [items, total] = await Promise.all([
    Listing.find(built.filter).populate("owner", "name").sort(sort).skip(skip).limit(limit),
    Listing.countDocuments(built.filter)
  ]);
  return sendSuccess(res, items.map(item => listingData(item)), 200, pageMeta(page, limit, total));
}));

router.post("/", loadUser, allowRoles("owner"), upload.array("images", 6), asyncHandler(async (req, res) => {
  const data = await parseListingBody(req);
  const listing = await Listing.create({ ...data, owner: req.user._id });
  await listing.populate("owner", "name phone");
  return sendSuccess(res, listingData(listing, { full: true, authenticated: true, showRejection: true }), 201);
}));

router.get("/:id/reviews", optionalAuth, asyncHandler(async (req, res) => {
  if (!validId(req.params.id)) return fail(res, 400, "VALIDATION_ERROR", "Invalid listing ID.");
  const listing = await Listing.findById(req.params.id);
  if (!listing) return fail(res, 404, "NOT_FOUND", "Listing not found.");
  const allowed = req.user && (req.user.role === "admin" || String(listing.owner) === String(req.user._id));
  if (listing.status !== "active" && !allowed) return fail(res, 404, "NOT_FOUND", "Listing not found.");
  const { page, limit, skip } = pagination(req.query);
  const [reviews, total] = await Promise.all([
    Review.find({ listing: listing._id }).populate("user", "name").sort({ createdAt: -1 }).skip(skip).limit(limit),
    Review.countDocuments({ listing: listing._id })
  ]);
  return sendSuccess(res, reviews, 200, pageMeta(page, limit, total));
}));

router.get("/:id", optionalAuth, asyncHandler(async (req, res) => {
  if (!validId(req.params.id)) return fail(res, 400, "VALIDATION_ERROR", "Invalid listing ID.");
  const listing = await Listing.findById(req.params.id).populate("owner", "name phone");
  if (!listing) return fail(res, 404, "NOT_FOUND", "Listing not found.");
  const isOwner = req.user && String(listing.owner._id) === String(req.user._id);
  const isAdmin = req.user && req.user.role === "admin";
  if (listing.status !== "active" && !isOwner && !isAdmin) return fail(res, 404, "NOT_FOUND", "Listing not found.");
  return sendSuccess(res, listingData(listing, {
    full: true,
    authenticated: Boolean(req.user),
    showRejection: Boolean(isOwner || isAdmin)
  }));
}));

router.put("/:id", loadUser, allowRoles("owner"), upload.array("images", 6), asyncHandler(async (req, res) => {
  if (!validId(req.params.id)) return fail(res, 400, "VALIDATION_ERROR", "Invalid listing ID.");
  const listing = await Listing.findById(req.params.id);
  if (!listing) return fail(res, 404, "NOT_FOUND", "Listing not found.");
  if (String(listing.owner) !== String(req.user._id)) return fail(res, 403, "FORBIDDEN", "You do not own this listing.");
  const oldImages = [...listing.images];


  const keptImages = normalizeArray(req.body.keepImages);

  if (keptImages.some(url =>
    !listing.images.some(image => image.url === url)
  )) {
    return fail(res, 400, "VALIDATION_ERROR", "Only images already attached to this listing can be kept.", {
      keepImages: "One or more image URLs do not belong to this listing."
    });
  }

const data = await parseListingBody(req, true, listing.images);

  Object.assign(listing, data, { status: "pending", rejectionReason: null });
  await listing.save();

  const keptPublicIds = new Set(
    listing.images.map(image => image.publicId)
  );

  const removedImages = oldImages.filter(
    image => !keptPublicIds.has(image.publicId)
  );

  await deleteFromCloudinary(removedImages);

  await listing.populate("owner", "name phone");
  return sendSuccess(res, listingData(listing, { full: true, authenticated: true, showRejection: true }));
}));

router.delete("/:id", loadUser, allowRoles("owner"), asyncHandler(async (req, res) => {
  if (!validId(req.params.id)) return fail(res, 404, "NOT_FOUND", "Listing not found.");
  const listing = await Listing.findById(req.params.id);
  if (!listing) return fail(res, 404, "NOT_FOUND", "Listing not found.");
  if (String(listing.owner) !== String(req.user._id)) return fail(res, 403, "FORBIDDEN", "You do not own this listing.");
  await deleteListingChildren(listing._id);
  await listing.deleteOne();
  await deleteFromCloudinary(listing.images || []);
  return sendSuccess(res, { deleted: true });
}));

module.exports = router;
