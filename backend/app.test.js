const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server-core");
const { createCache, connectCache } = require("./cache");
const { z } = require("./validation");

test("cache separates users, merges concurrent calls and recovers from failure", async () => {
  const map = new Map();
  const store = { status: "ready", get: async k => map.get(k), set: async (k,v) => map.set(k,v) };
  const cache = createCache(store);
  let calls = 0;
  const load = user => cache([user, "prompt"], 60, z.number(), async () => ++calls);
  assert.deepEqual(await Promise.all([load("a"), load("a")]), [1, 1]);
  assert.equal(await load("a"), 1);
  assert.equal(await load("b"), 2);
  await assert.rejects(cache(["c","prompt"], 60, z.number(), async () => null));
  assert.equal(await load("c"), 3);
  store.get = store.set = async () => { throw Error("offline"); };
  assert.equal(await load("a"), 4);
});

test("Redis round trip", {skip: !process.env.TEST_REDIS_URL}, async t => {
  const client = connectCache(process.env.TEST_REDIS_URL);
  t.after(() => client.disconnect());
  await require("node:events").once(client, "ready", {signal: AbortSignal.timeout(5000)});
  const cache = createCache(client);
  const key = [crypto.randomUUID()];
  const read = n => cache(key, 10, z.number(), async () => n);
  assert.equal(await read(1), 1);
  assert.equal(await read(2), 1);
});

test("two users, pagination, private actions and deletion", async t => {
  process.env.DOTENV_CONFIG_PATH = "/dev/null";
  process.env.JWT_SECRET = crypto.randomUUID();
  process.env.REDIS_URL = "";
  const db = await MongoMemoryServer.create();
  t.after(async () => { await mongoose.disconnect(); await db.stop(); });
  await mongoose.connect(db.getUri());
  const server = require("./server").listen(0, "127.0.0.1");
  await require("node:events").once(server, "listening");
  t.after(() => server.close());
  async function api(path, token, body, status = 200, method = body ? "POST" : "GET") {
    const r = await fetch("http://127.0.0.1:" + server.address().port + "/api/" + path, {
      method, headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
      body: body ? JSON.stringify(body) : undefined
    });
    const data = await r.json();
    assert.equal(r.status, status, path + " " + data.message);
    return data;
  }
  const register = name => api("auth/register", null, {name, email:name+"@example.com",password:"test-pass"}, 201);
  const a = await register("a"), b = await register("b");
  const questions = [{question:"What is JS?",answer:"A language"}];
  const fields = {role:"Dev",experience:"0",topicsToFocus:"JS",questions};
  await api("ai/generate-questions", a.token, {...fields,numberOfQuestions:500},400);
  const {session} = await api("sessions/create",a.token,fields,201);
  const path = "sessions/" + session._id;
  const q = "questions/" + session.questions[0];
  const extra = {sessionId:session._id,questions};
  await api(path,b.token,null,404);
  await api(path,b.token,null,404,"DELETE");
  await api("questions/add",b.token,extra,404);
  for (const [suffix, body] of [["pin",{}],["practice",{practiced:true}],["note",{note:"private"}]]) {
    await api(q+"/"+suffix,b.token,body,404);
    await api(q+"/"+suffix,a.token,body);
  }
  await api("questions/add",a.token,extra,201);
  const first = (await api(path,a.token)).session.questions[0];
  assert.ok(first.practiced && first.isPinned && first.note === "private");
  const summaries = await api("sessions/my-sessions",a.token);
  assert.equal(summaries[0].questionCount,2);
  assert.ok(!("questions" in summaries[0]));
  await require("./models/Session").insertMany(Array.from({length:20},()=>({...fields,user:a._id,questions:[]})));
  const page = await api("sessions/my-sessions",a.token);
  assert.equal(page.length,20);
  const last = page.at(-1);
  const next = await api("sessions/my-sessions?before="+last.createdAt+"_"+last._id,a.token);
  assert.equal(next[0]._id,session._id);
  await api(path,a.token,null,200,"DELETE");
  assert.equal(await require("./models/Question").countDocuments(),0);
});
