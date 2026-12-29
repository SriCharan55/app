const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server-core");
const Session = require("./models/Session");
const Question = require("./models/Question");

test("question pages and session progress", async t => {
  process.env.JWT_SECRET = crypto.randomUUID();
  process.env.REDIS_URL = "";
  const db = await MongoMemoryServer.create();
  t.after(async () => { await mongoose.disconnect(); await db.stop(); });
  await mongoose.connect(db.getUri());
  await Question.init();
  const server = require("./server").listen(0, "127.0.0.1");
  await require("node:events").once(server, "listening");
  t.after(() => server.close());
  const base = "http://127.0.0.1:" + server.address().port + "/api";
  async function register(name) {
    const r = await fetch(base + "/auth/register", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email: name+"@example.com", password: "test-pass" }),
    });
    assert.equal(r.status, 201);
    return r.json();
  }
  const owner = await register("owner"), other = await register("other");
  const session = await Session.create({user: owner._id, role:"Developer", topicsToFocus:"JS"});
  async function get(path, status = 200, user = owner) {
    const r = await fetch(base + "/sessions/" + session.id + path, {
      headers: { Authorization: "Bearer " + user.token },
    });
    assert.equal(r.status, status, path);
    return r.json();
  }
  assert.equal((await get("/progress")).progressPercentage, 0);
  assert.deepEqual((await get("/questions")).questions, []);
  for (const path of ["/progress", "/questions"]) {
    await get(path, 404, other);
    await get(path, 401, {});
  }
  const rows = Array.from({ length: 1000 }, (_, i) => ({
    _id: new mongoose.Types.ObjectId(), session: session._id,
    question: (i >= 960 ? "Redis [TTL] " : "JS ") + i,
    answer: "x".repeat(2000), isPinned: i % 40 === 0,
    ...(i === 999 ? {} : { practiced: i % 2 === 0 }),
    createdAt: new Date(1700000000000 + Math.floor(i / 100)),
  }));
  await Question.collection.insertMany(rows);
  session.questions = rows.map(q => q._id);
  await session.save();
  const stats = await get("/progress");
  assert.deepEqual(stats, { totalQuestions:1000, pinnedQuestions:25, readQuestions:500,
    unreadQuestions:500, progressPercentage:50 });

  const first = await get("/questions");
  assert.equal(first.questions.length, 20);
  assert.ok(!first.session.questions);
  const cursor = first.pagination.nextCursor;
  for (const query of ["limit=0", "limit=51", "limit=abc", "filter=unknown",
    "cursor=bad", "search=%00", "search="+"x".repeat(201), "filter=read&cursor="+cursor]) {
    await get("/questions?" + query, 400);
  }
  const ordered = [...rows].sort((a,b) => Number(b.isPinned) - Number(a.isPinned));
  async function verify(query, expected) {
    let next = null;
    const seen = [];
    do {
      const page = await get("/questions?" + query + (next ? "&cursor="+next : ""));
      seen.push(...page.questions.map(q => q._id));
      next = page.pagination.nextCursor;
      assert.equal(Boolean(next), page.pagination.hasMore);
      assert.ok(!next || (page.questions.length && seen.length < expected.length));
    } while (next);
    assert.deepEqual(seen, expected.map(q => String(q._id)));
  }
  await verify("filter=all", ordered);
  await verify("filter=pinned", ordered.filter(q => q.isPinned));
  await verify("filter=read&limit=50", ordered.filter(q => q.practiced));
  await verify("filter=unread&limit=50", ordered.filter(q => !q.practiced));
  await verify("search=rEdIs&filter=unread&limit=7", ordered.filter(q => !q.practiced && q.question.startsWith("Redis")));
  await verify("search=%5BTTL%5D", ordered.filter(q => q.question.includes("[TTL]")));
  await verify("search=.*", []);
  assert.deepEqual(await get("/progress"), stats);

  const plan = await Question.find({ session: session._id })
    .sort({ isPinned:-1, createdAt:1, _id:1 }).limit(21).explain("executionStats");
  const { totalDocsExamined, totalKeysExamined } = plan.executionStats;
  const winning = JSON.stringify(plan.queryPlanner.winningPlan);
  assert.match(winning, /session_1_isPinned_-1_createdAt_1__id_1/);
  const bytes = value => Buffer.byteLength(JSON.stringify(value));
  const legacy = await get("");
  assert.equal(legacy.session.questions.length, 1000);
  console.log({ totalDocsExamined, totalKeysExamined, legacyBytes:bytes(legacy), pageBytes:bytes(first) });
  for (const path of ["", "/questions", "/progress"]) {
    const times = [];
    for (let i = 0; i < 7; i++) {
      const start = performance.now();
      await get(path);
      times.push(performance.now() - start);
    }
    console.log(path || "legacy", "median ms", times.sort((a,b) => a-b)[3].toFixed(1));
  }
});
