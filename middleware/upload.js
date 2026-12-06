// const multer = require("multer");
// const path = require("path");

// const storage = multer.diskStorage({
//   destination: (req, file, callback) => callback(null, path.join(__dirname, "../uploads")),
//   filename: (req, file, callback) => {
//     const safeName = file.originalname.replace(/[^a-zA-Z0-9.-]/g, "_");
//     callback(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}-${safeName}`);
//   }
// });

// const upload = multer({
//   storage,
//   limits: { fileSize: 5 * 1024 * 1024, files: 6 },
//   fileFilter: (req, file, callback) => {
//     const allowed = ["image/jpeg", "image/png", "image/webp"];
//     if (!allowed.includes(file.mimetype)) {
//       const error = new Error("Only JPEG, PNG and WebP images are allowed.");
//       error.code = "UPLOAD_INVALID";
//       return callback(error);
//     }
//     callback(null, true);
//   }
// });

// module.exports = upload;




const multer = require("multer");

const upload = multer({
  storage: multer.memoryStorage(),

  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB per image
    files: 6
  },

  fileFilter: (req, file, callback) => {
    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp"
    ];

    if (!allowedTypes.includes(file.mimetype)) {
      return callback(
        new Error("Only JPEG, PNG and WebP images are allowed.")
      );
    }

    callback(null, true);
  }
});

module.exports = upload;
