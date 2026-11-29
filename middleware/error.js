const { fail } = require("../utils/helpers");

function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  if (error.code === 11000) {
    return fail(res, 409, "EMAIL_EXISTS", "An account with this email already exists.");
  }
  if (error.name === "ValidationError" || error.name === "CastError") {
    return fail(res, 400, "VALIDATION_ERROR", error.message || "Please check the submitted information.", error.fields);
  }
  if (error.name === "MulterError" || error.code === "UPLOAD_INVALID") {
    return fail(res, 400, "UPLOAD_INVALID", error.message || "The uploaded images are invalid.");
  }

  console.error(error);
  return fail(res, 500, "SERVER_ERROR", "Something went wrong on the server.");
}

module.exports = errorHandler;
