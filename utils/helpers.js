const mongoose = require("mongoose");
const { Listing, Shortlist, Inquiry, Review } = require("../models");

function sendSuccess(res, data, status = 200, meta) {
  const body = { success: true, data };
  if (meta) body.meta = meta;
  return res.status(status).json(body);
}

function fail(res, status, code, message, fields) {
  const error = { code, message };
  if (fields && Object.keys(fields).length) error.fields = fields;
  return res.status(status).json({ success: false, error });
}

function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

function pagination(query) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(query.limit, 10) || 10));
  return { page, limit, skip: (page - 1) * limit };
}

function pageMeta(page, limit, total) {
  return { page, limit, total, totalPages: total === 0 ? 0 : Math.ceil(total / limit) };
}

function validId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

function normalizeArray(value) {
  if (Array.isArray(value)) return value;
  if (value === undefined || value === null || value === "") return [];
  return [value];
}

function parseAmenities(value) {
  return normalizeArray(value).flatMap(item => String(item).split(","))
    .map(item => item.trim()).filter(Boolean);
}

function publicUser(user) {
  return {
    _id: user._id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt
  };
}

function listingData(listing, options = {}) {
  const item = listing.toObject ? listing.toObject() : listing;
  const owner = item.owner && typeof item.owner === "object"
    ? { _id: item.owner._id, name: item.owner.name }
    : item.owner;
  
  const imageUrls = (item.images || [])
    .map(image => typeof image === "string" ? image : image.url)
    .filter(Boolean);

  if (options.full) {
    if (owner && options.authenticated && item.owner.phone) owner.phone = item.owner.phone;
    return {
      ...item,
      owner,
      images: imageUrls,
      rejectionReason: options.showRejection ? item.rejectionReason : null
    };
  }
  return {
    _id: item._id,
    owner,
    title: item.title,
    rent: item.rent,
    deposit: item.deposit,
    sharingType: item.sharingType,
    genderPreference: item.genderPreference,
    food: item.food,
    amenities: item.amenities,
    images: imageUrls,
    address: item.address,
    location: item.location,
    status: item.status,
    avgRating: item.avgRating || 0,
    reviewCount: item.reviewCount || 0,
    createdAt: item.createdAt,
    ...(options.distanceKm !== undefined ? { distanceKm: options.distanceKm } : {})
  };
}

async function updateListingRating(listingId) {
  const result = await Review.aggregate([
    { $match: { listing: new (require("mongoose").Types.ObjectId)(listingId) } },
    { $group: { _id: "$listing", average: { $avg: "$rating" }, count: { $sum: 1 } } }
  ]);
  await Listing.findByIdAndUpdate(listingId, {
    avgRating: result.length ? Number(result[0].average.toFixed(2)) : 0,
    reviewCount: result.length ? result[0].count : 0
  });
}

async function deleteListingChildren(listingId) {
  await Promise.all([
    Shortlist.deleteMany({ listing: listingId }),
    Inquiry.deleteMany({ listing: listingId }),
    Review.deleteMany({ listing: listingId })
  ]);
}

function rejectMongoOperators(query) {
  for (const key of Object.keys(query)) {
    if (key.includes("$") || key.includes("[") || key.includes("]")) return true;
    if (query[key] && typeof query[key] === "object") return true;
  }
  return false;
}

module.exports = {
  sendSuccess, fail, asyncHandler, pagination, pageMeta, validId,
  normalizeArray, parseAmenities, publicUser, listingData,
  updateListingRating, deleteListingChildren, rejectMongoOperators
};
