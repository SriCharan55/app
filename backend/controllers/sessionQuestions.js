const { createHash } = require("node:crypto");
const Session = require("../models/Session");
const Question = require("../models/Question");
const { id, z } = require("../validation");

const pageOptions = z.object({
  filter: z.enum(["all", "pinned", "read", "unread"]).default("all"),
  search: z.string().regex(/^[^\x00]*$/).trim().max(200).default(""),
  limit: z.string().regex(/^[1-9]\d?$/).default("20").transform(Number).pipe(z.number().max(50)),
  cursor: z.string().min(1).max(512).regex(/^[\w-]+$/).optional(),
}).strict();

const order = { isPinned: -1, createdAt: 1, _id: 1 };
const position = z.object({
  scope: z.string(),
  isPinned: z.boolean(),
  createdAt: z.string().datetime(),
  _id: id,
}).strict();

function encodeCursor(scope, { isPinned, createdAt, _id }) {
  return Buffer.from(JSON.stringify({ scope, isPinned, createdAt, _id })).toString("base64url");
}

function after(cursor, scope) {
  let decoded;
  try {
    decoded = JSON.parse(Buffer.from(cursor, "base64url").toString());
  } catch {
    return null;
  }
  const parsed = position.safeParse(decoded);
  if (!parsed.success || parsed.data.scope !== scope) return null;
  const { isPinned, _id } = parsed.data;
  const createdAt = new Date(parsed.data.createdAt);
  // Continue within the same pin group, then cross into unpinned rows.
  const clauses = [
    { isPinned, createdAt, _id: { $gt: _id } },
    { isPinned, createdAt: { $gt: createdAt } },
  ];
  if (isPinned) clauses.push({ isPinned: false });
  return clauses;
}

function ownedSession(req) {
  return Session.findOne({ _id: id.parse(req.params.id), user: req.user._id })
    .select("_id role experience topicsToFocus description createdAt updatedAt").lean();
}

exports.listQuestions = async (req, res) => {
  const { filter, search, limit, cursor } = pageOptions.parse(req.query);
  const session = await ownedSession(req);
  if (!session) return res.status(404).json({ message: "Session not found" });

  const scope = createHash("sha256").update(JSON.stringify([session._id, filter, search])).digest("hex");
  const match = { session: session._id };
  if (filter === "pinned") match.isPinned = true;
  if (filter === "read") match.practiced = true;
  if (filter === "unread") match.practiced = { $ne: true };
  if (search) {
    const literal = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    match.question = new RegExp(literal, "i");
  }
  if (cursor) {
    match.$or = after(cursor, scope);
    if (!match.$or) return res.status(400).json({ message: "Invalid cursor for this query" });
  }

  const questions = await Question.find(match).select("question answer isPinned practiced createdAt")
    .sort(order).limit(limit + 1).lean();
  const hasMore = questions.length > limit;
  if (hasMore) questions.pop();
  const nextCursor = hasMore ? encodeCursor(scope, questions.at(-1)) : null;
  res.json({ session, questions, pagination: { hasMore, nextCursor } });
};

exports.getProgress = async (req, res) => {
  const session = await ownedSession(req);
  if (!session) return res.status(404).json({ message: "Session not found" });
  const [stats] = await Question.aggregate([
    { $match: { session: session._id } },
    { $group: {
      _id: null,
      totalQuestions: { $sum: 1 },
      readQuestions: { $sum: { $cond: ["$practiced", 1, 0] } },
      pinnedQuestions: { $sum: { $cond: ["$isPinned", 1, 0] } },
    } },
  ]);
  const { totalQuestions = 0, readQuestions = 0, pinnedQuestions = 0 } = stats || {};
  res.json({
    totalQuestions, readQuestions, pinnedQuestions,
    unreadQuestions: totalQuestions - readQuestions,
    progressPercentage: totalQuestions ? Math.round(100 * readQuestions / totalQuestions) : 0,
  });
};
