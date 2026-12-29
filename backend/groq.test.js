const test = require("node:test");
const assert = require("node:assert/strict");
process.env.REDIS_URL = "";
process.env.GROQ_API_KEY = "test-only";
const ai = require("./controllers/aiController");

test("Learn More sends a server-side Groq request and validates the drawer response", async t => {
  const expected = { title: "Caching", explanation: "Reuse previous results." };
  const request = t.mock.method(global, "fetch", async (url, options) => {
    assert.equal(url, "https://api.groq.com/openai/v1/chat/completions");
    assert.equal(options.headers.Authorization, "Bearer test-only");
    assert.equal(JSON.parse(options.body).response_format.type, "json_object");
    return Response.json({ choices: [{ message: { content: JSON.stringify(expected) } }] });
  });
  const req = { user: { id: "test" }, body: { question: "What is caching?" } };
  const res = { json: data => data, status: () => res };
  assert.deepEqual(await ai.generateConceptExplanation(req, res), expected);
  request.mock.mockImplementation(async () => new Response(null, { status: 429 }));
  assert.match((await ai.generateConceptExplanation(req, res)).message, /limit/);
});

test("Groq question object becomes the array expected by the session form", async t => {
  const questions = [{ question: "What is JS?", answer: "A programming language." }];
  t.mock.method(global, "fetch", async () => Response.json({
    choices: [{ message: { content: JSON.stringify({ questions }) } }]
  }));
  const body = { role: "Developer", experience: 0, topicsToFocus: "JS", numberOfQuestions: 1 };
  assert.deepEqual(await ai.generateInterviewQuestions({ user: { id: "test" }, body }, { json: data => data }), questions);
});
