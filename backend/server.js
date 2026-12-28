if (require.main === module) require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");
const connectDB = require("./config/db");

const authRoutes = require("./routes/authRoutes");
const sessionRoutes = require("./routes/sessionRoutes");
const questionRoutes = require("./routes/questionRoutes");
const { protect } = require("./middlewares/authMiddleware");
const { generateInterviewQuestions, generateConceptExplanation } = require("./controllers/aiController");



const app = express();

const { rateLimit } = require("express-rate-limit");
const { z, text } = require("./validation");
const allowed = (process.env.CLIENT_ORIGINS || "http://localhost:5173").split(",").map(s => s.trim());
app.use(require("helmet")({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(cors({ origin: allowed }));
app.use(express.json({ limit: "512kb" }));
app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  next();
});
const limit = (count, extra = {}) => rateLimit({
  windowMs: 60000, limit: count, message: { message: "Too many requests. Try again in a minute." },
  ...extra
});
const credentials = z.object({ email: z.string().email().max(254), password: z.string().min(1).max(256) });
const validate = schema => (req, res, next) => {
  req.body = schema.parse(req.body);
  next();
};
app.post("/api/auth/login", limit(10), validate(credentials));
app.post("/api/auth/register", limit(5), validate(credentials.extend({
  name: text(100), password: z.string().min(8).max(72),
  profileImageUrl: z.string().max(2048).nullish()
})));
app.post("/api/auth/upload-image", limit(5));
app.use("/api/auth", authRoutes);
app.use("/api/sessions", sessionRoutes);
app.use("/api/questions", questionRoutes);
app.use("/api/ai", protect, limit(10, { keyGenerator: req => req.user.id }));
app.post("/api/ai/generate-questions", generateInterviewQuestions);
app.post("/api/ai/generate-explanation", generateConceptExplanation);
app.use("/uploads", express.static(path.join(__dirname, "uploads")));
app.get("/health", (req, res) => {
  const ready = require("mongoose").connection.readyState === 1;
  res.status(ready ? 200 : 503).json({ ready });
});
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err instanceof z.ZodError || err.type === "entity.parse.failed" || err.name === "MulterError") {
    return res.status(400).json({ message: "Check your input and try again." });
  }
  if (err.status === 413) return res.status(413).json({ message: "Request too large" });
  console.error(req.method, req.path, err.name);
  res.status(500).json({ message: "Server error" });
});
if (require.main === module) {
  require("fs").mkdirSync(path.join(__dirname, "uploads"), { recursive: true });
  connectDB().then(() => app.listen(process.env.PORT || 5000));
}
module.exports = app;
