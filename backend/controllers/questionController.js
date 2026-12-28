const Question = require("../models/Question");
const Session = require("../models/Session");
const { z, id, questions } = require("../validation");

const missing = res => res.status(404).json({ message: "Resource not found" });

exports.addQuestionsToSession = async (req, res) => {
  const { sessionId, questions: items } = z.object({ sessionId: id, questions }).parse(req.body);
  const owner = { _id: sessionId, user: req.user._id };
  if (!(await Session.exists(owner))) return missing(res);
  const docs = items.map(q => new Question({ ...q, session: sessionId }));
  const ids = docs.map(q => q._id);
  try {
    await Question.insertMany(docs);
    const result = await Session.updateOne(owner, { $push: { questions: { $each: ids } } });
    if (!result.matchedCount) {
      await Question.deleteMany({ _id: { $in: ids } });
      return missing(res);
    }
  } catch (error) {
    if (!(await Session.exists({ ...owner, questions: { $in: ids } }))) {
      await Question.deleteMany({ _id: { $in: ids } });
    }
    throw error;
  }
  res.status(201).json(docs);
};

async function update(req, res, change) {
  const _id = id.parse(req.params.id);
  const item = await Question.findById(_id).select("session").lean();
  if (!item || !(await Session.exists({ _id: item.session, user: req.user._id, questions: _id }))) {
    return missing(res);
  }
  const question = await Question.findOneAndUpdate({ _id, session: item.session }, change, { new: true });
  if (!question) return missing(res);
  res.json({ success: true, question });
}

exports.togglePinQuestion = (req, res) =>
  update(req, res, [{ $set: { isPinned: { $not: ["$isPinned"] } } }]);
exports.updateQuestionNote = (req, res) =>
  update(req, res, { $set: { note: z.string().max(5000).parse(req.body?.note) } });
exports.practice = (req, res) =>
  update(req, res, { $set: { practiced: z.boolean().parse(req.body?.practiced) } });
