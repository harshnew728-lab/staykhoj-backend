const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const rateLimit = require("express-rate-limit");
const { User } = require("../models");
const { sendSuccess, fail, asyncHandler, publicUser } = require("../utils/helpers");
const { loadUser } = require("../middleware/auth");

const router = express.Router();
const profileRouter = express.Router();
const loginLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => fail(res, 429, "RATE_LIMITED", "Too many login attempts. Try again later.")
});

router.post("/register", asyncHandler(async (req, res) => {
  const { name, email, phone, password, role } = req.body;
  const fields = {};
  if (!name || name.trim().length < 2 || name.trim().length > 60) fields.name = "Name must be 2–60 characters.";
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fields.email = "Enter a valid email.";
  if (!phone || String(phone).trim().length < 7) fields.phone = "Phone must contain at least 7 characters.";
  if (!password || password.length < 8) fields.password = "Password must contain at least 8 characters.";
  if (!["seeker", "owner"].includes(role)) fields.role = "Role must be seeker or owner.";
  if (Object.keys(fields).length) return fail(res, 400, "VALIDATION_ERROR", "Please correct the highlighted fields.", fields);

  const user = await User.create({
    name: name.trim(), email: email.toLowerCase().trim(), phone: String(phone).trim(),
    password: await bcrypt.hash(password, 10), role
  });
  return sendSuccess(res, { user: publicUser(user) }, 201);
}));

router.post("/login", loginLimit, asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return fail(res, 400, "VALIDATION_ERROR", "Email and password are required.", {
    ...(!email ? { email: "Email is required." } : {}),
    ...(!password ? { password: "Password is required." } : {})
  });

  const user = await User.findOne({ email: email.toLowerCase().trim() }).select("+password");
  if (!user || !(await bcrypt.compare(password, user.password))) {
    return fail(res, 401, "INVALID_CREDENTIALS", "Email or password is incorrect.");
  }
  if (!user.isActive) return fail(res, 403, "ACCOUNT_DEACTIVATED", "Your account is deactivated.");

  const token = jwt.sign({ sub: user._id.toString(), role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d"
  });
  return sendSuccess(res, { token, user: publicUser(user) });
}));

profileRouter.get("/me", loadUser, asyncHandler(async (req, res) => {
  return sendSuccess(res, publicUser(req.user));
}));

profileRouter.patch("/me", loadUser, asyncHandler(async (req, res) => {
  const fields = {};
  if (req.body.name !== undefined) {
    if (typeof req.body.name !== "string" || req.body.name.trim().length < 2 || req.body.name.trim().length > 60) {
      fields.name = "Name must be 2–60 characters.";
    }
  }
  if (req.body.phone !== undefined && String(req.body.phone).trim().length < 7) {
    fields.phone = "Phone must contain at least 7 characters.";
  }
  if (Object.keys(fields).length) return fail(res, 400, "VALIDATION_ERROR", "Please correct the highlighted fields.", fields);

  if (req.body.name !== undefined) req.user.name = req.body.name.trim();
  if (req.body.phone !== undefined) req.user.phone = String(req.body.phone).trim();
  await req.user.save();
  return sendSuccess(res, publicUser(req.user));
}));

module.exports = { authRouter: router, profileRouter };
