
const cloudinary = require("../config/cloudinary");

async function deleteFromCloudinary(images) {
  const publicIds = images
    .map(image => {
      if (typeof image === "string") return null;
      return image.publicId;
    })
    .filter(Boolean);

  if (publicIds.length === 0) return;

  const results = await Promise.allSettled(
    publicIds.map(publicId =>
      cloudinary.uploader.destroy(publicId)
    )
  );

  const failed = results.filter(result => result.status === "rejected");

  if (failed.length > 0) {
    console.error(
      "Some Cloudinary images could not be deleted:",
      failed
    );
  }
}

module.exports = deleteFromCloudinary;
