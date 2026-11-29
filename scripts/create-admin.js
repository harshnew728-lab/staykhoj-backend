require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const { User } = require("../models");

async function main() {
  const [email, password, name, phone] = process.argv.slice(2);
  if (!email || !password || !name || !phone) {
    console.log('Usage: node scripts/create-admin.js email password "Name" phone');
    process.exit(1);
  }
  await mongoose.connect(process.env.MONGODB_URI);
  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    console.log("A user with that email already exists.");
    await mongoose.disconnect();
    process.exit(0);
  }
  await User.create({
    email: email.toLowerCase(),
    password: await bcrypt.hash(password, 10),
    name,
    phone,
    role: "admin"
  });
  console.log("Admin account created.");
  await mongoose.disconnect();
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
