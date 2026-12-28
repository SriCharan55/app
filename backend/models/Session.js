const mongoose = require("mongoose");

const sessionSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  role: { type: String, required: true},
  experience: { type: String, required: true, default: "Fresher" },
  topicsToFocus: { type: String, required: true },
  description: String,
  questions: [{ type: mongoose.Schema.Types.ObjectId, ref: "Question" }],
}, { timestamps: true });

sessionSchema.index({ user: 1, createdAt: -1, _id: -1 });
module.exports = mongoose.model("Session", sessionSchema);
