
// const cloudinary = require("../config/cloudinary");

// function uploadToCloudinary(file) {
//   return new Promise((resolve, reject) => {
//     const stream = cloudinary.uploader.upload_stream(
//       {
//         folder: "staykhoj/listings",
//         resource_type: "image"
//       },
//       (error, result) => {
//         if (error) {
//           return reject(error);
//         }

//         resolve({
//           url: result.secure_url,
//           publicId: result.public_id
//         });
//       }
//     );

//     stream.end(file.buffer);
//   });
// }

// module.exports = uploadToCloudinary;

const cloudinary = require("../config/cloudinary");

function uploadToCloudinary(file) {
  return new Promise((resolve, reject) => {
    console.log("Starting upload:", file.originalname);

    const stream = cloudinary.uploader.upload_stream(
      {
        folder: "staykhoj/listings",
        resource_type: "image"
      },
      (error, result) => {
        if (error) {
          console.error("Cloudinary upload failed:", error);
          return reject(error);
        }

        console.log("Upload successful:", file.originalname);

        resolve({
          url: result.secure_url,
          publicId: result.public_id
        });
      }
    );

    stream.on("error", error => {
      console.error("Upload stream error:", error);
      reject(error);
    });

    stream.end(file.buffer);
  });
}

module.exports = uploadToCloudinary;