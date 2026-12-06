require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");
const connectDB = require("./config/db");
const errorHandler = require("./middleware/error");

const app = express();
const allowedOrigins = [
  "http://localhost:5173",
  "http://localhost:5174",
  "https://staykhojfrontend.vercel.app",
  process.env.FRONTEND_URL
].filter(Boolean);

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error("Origin is not allowed by CORS."));
  },
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Authorization", "Content-Type"]
}));
app.use(express.json({ limit: "1mb" }));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

app.get("/", (req, res) => res.json({ message: "StayKhoj API is running." }));

const { authRouter, profileRouter } = require("./routes/auth");
app.use("/api/auth", authRouter);
app.use("/api/users", profileRouter);
app.use("/api/listings", require("./routes/listings"));
app.use("/api/shortlist", require("./routes/shortlist"));
app.use("/api/inquiries", require("./routes/inquiries"));
app.use("/api/reviews", require("./routes/reviews"));
app.use("/api/admin", require("./routes/admin"));

app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: { code: "NOT_FOUND", message: "API endpoint not found." }
  });
});
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

connectDB()
  .then(() => {
    app.listen(PORT, () => console.log(`StayKhoj server running on port ${PORT}`));
  })
  .catch(error => {
    console.error("Could not connect to MongoDB:", error.message);
    process.exit(1);
  });
