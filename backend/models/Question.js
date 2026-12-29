const mongoose = require("mongoose");

const questionSchema = new mongoose.Schema({
  session: { type: mongoose.Schema.Types.ObjectId, ref: "Session" },
  question: String,
  answer: String,
  note: String,
  practiced: { type: Boolean, default: false },
  isPinned: { type: Boolean, default: false },
}, { timestamps: true });

questionSchema.index({ session: 1 });
questionSchema.index({ session: 1, isPinned: -1, createdAt: 1, _id: 1 });
module.exports = mongoose.model("Question", questionSchema);
