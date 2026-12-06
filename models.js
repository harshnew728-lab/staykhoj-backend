const mongoose = require("mongoose");


const userSchema = new mongoose.Schema({
  name: { type: String, required: true, minlength: 2, maxlength: 60, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  phone: { type: String, required: true, minlength: 7, trim: true },
  password: { type: String, required: true, select: false },
  role: { type: String, enum: ["seeker", "owner", "admin"], required: true },
  isActive: { type: Boolean, default: true }
}, { timestamps: true });

const listingSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  title: { type: String, required: true, minlength: 3, maxlength: 100, trim: true },
  description: { type: String, maxlength: 2000, default: "" },
  rent: { type: Number, required: true, min: 1 },
  deposit: { type: Number, min: 0, default: 0 },
  sharingType: { type: String, enum: ["single", "double", "triple"], required: true },
  genderPreference: { type: String, enum: ["boys", "girls", "any"], required: true },
  food: { type: String, enum: ["with meals", "without meals", "kitchen"], required: true },
  amenities: { type: [String], default: [] },
  // images: { type: [String], default: [] },

  images: {
    type: [
      {
        url: { type: String, required: true },
        publicId: { type: String, required: true }
      }
    ],
    default: []
  },

  address: { type: String, required: true, trim: true },
  location: {
    type: { type: String, enum: ["Point"], default: "Point" },
    coordinates: { type: [Number], required: true }
  },
  status: { type: String, enum: ["pending", "active", "rejected"], default: "pending" },
  rejectionReason: { type: String, default: null },
  avgRating: { type: Number, default: 0 },
  reviewCount: { type: Number, default: 0 }
}, { timestamps: true });

listingSchema.index({ location: "2dsphere" });
listingSchema.index({ status: 1, rent: 1 });

const shortlistSchema = new mongoose.Schema({
  seeker: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  listing: { type: mongoose.Schema.Types.ObjectId, ref: "Listing", required: true }
}, { timestamps: true });
shortlistSchema.index({ seeker: 1, listing: 1 }, { unique: true });

const inquirySchema = new mongoose.Schema({
  listing: { type: mongoose.Schema.Types.ObjectId, ref: "Listing", required: true },
  seeker: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  message: { type: String, required: true, minlength: 1, maxlength: 500 },
  status: { type: String, enum: ["new", "contacted", "closed"], default: "new" }
}, { timestamps: true });

const reviewSchema = new mongoose.Schema({
  listing: { type: mongoose.Schema.Types.ObjectId, ref: "Listing", required: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  rating: { type: Number, required: true, min: 1, max: 5, validate: Number.isInteger },
  comment: { type: String, required: true, minlength: 1, maxlength: 500 }
}, { timestamps: true });
reviewSchema.index({ listing: 1, user: 1 }, { unique: true });

module.exports = {
  User: mongoose.model("User", userSchema),
  Listing: mongoose.model("Listing", listingSchema),
  Shortlist: mongoose.model("Shortlist", shortlistSchema),
  Inquiry: mongoose.model("Inquiry", inquirySchema),
  Review: mongoose.model("Review", reviewSchema)
};
