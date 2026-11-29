const jwt = require("jsonwebtoken");
const { User } = require("../models");
const { fail } = require("../utils/helpers");

async function loadUser(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;
    if (!token) return fail(res, 401, "UNAUTHENTICATED", "Please log in.");

    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const userId = payload.sub || payload.id;
    const user = await User.findById(userId);
    if (!user) return fail(res, 401, "UNAUTHENTICATED", "Invalid login session.");
    if (!user.isActive) return fail(res, 403, "ACCOUNT_DEACTIVATED", "Your account is deactivated.");

    req.user = user;
    next();
  } catch (error) {
    return fail(res, 401, "UNAUTHENTICATED", "Invalid or expired login session.");
  }
}

function optionalAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return next();

  jwt.verify(token, process.env.JWT_SECRET, async (error, payload) => {
    if (!error) {
      try {
        const user = await User.findById(payload.sub || payload.id);
        if (user && user.isActive) req.user = user;
      } catch (_) {}
    }
    next();
  });
}

function allowRoles(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return fail(res, 403, "FORBIDDEN", "You do not have permission to perform this action.");
    }
    next();
  };
}

module.exports = { loadUser, optionalAuth, allowRoles };
