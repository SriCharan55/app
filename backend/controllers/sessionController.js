const Session = require("../models/Session");
const Question = require("../models/Question");
const { z, profile, questions, id } = require("../validation");

const owned = req => ({ _id: id.parse(req.params.id), user: req.user._id });
const missing = res => res.status(404).json({ message: "Session not found" });

exports.createSession = async (req, res) => {
  const { questions: items, ...fields } = profile.extend({
    description: z.string().max(2000).optional(), questions,
  }).parse(req.body);
  const session = new Session({ ...fields, user: req.user._id });
  try {
    const docs = await Question.insertMany(items.map(q => ({ ...q, session: session._id })));
    session.questions = docs.map(q => q._id);
    await session.save();
  } catch (error) {
    if (!(await Session.exists({ _id: session._id }))) {
      await Question.deleteMany({ session: session._id });
    }
    throw error;
  }
  res.status(201).json({ success: true, session });
};

exports.getMySessions = async (req, res) => {
  const filter = { user: req.user._id };
  if (req.query.before) {
    const [timestamp, cursor] = z.string().parse(req.query.before).split('_');
    const createdAt = z.coerce.date().parse(timestamp);
    filter.$or = [{ createdAt: { $lt: createdAt } }, { createdAt, _id: { $lt: id.parse(cursor) } }];
  }
  const sessions = await Session.find(filter).sort({ createdAt: -1, _id: -1 })
    .limit(20).lean();
  res.json(sessions.map(({ questions, ...summary }) => ({
    ...summary, questionCount: questions?.length ?? 0
  })));
};

exports.getSessionById = async (req, res) => {
  const session = await Session.findOne(owned(req)).populate({
    path: "questions", options: { sort: { isPinned: -1, createdAt: 1, _id: 1 } }
  }).lean();
  if (!session) return missing(res);
  res.json({ success: true, session });
};

exports.deleteSession = async (req, res) => {
  const session = await Session.findOneAndDelete(owned(req));
  if (!session) return missing(res);
  await Question.deleteMany({ session: session._id });
  res.json({ message: "Session deleted successfully" });
};
