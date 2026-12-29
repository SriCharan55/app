// Exercise the Learn More controller with a fresh request, without Redis or user data.
require("dotenv").config({ quiet: true });
process.env.REDIS_URL = "";
if (!process.env.GROQ_API_KEY?.trim() || process.env.GROQ_API_KEY.trim().startsWith("AIza")) {
  console.error("Set GROQ_API_KEY in backend/.env using a Groq key.");
  process.exitCode = 1;
} else {
  const { generateConceptExplanation } = require("./controllers/aiController");
  const req = { user: { id: "verification" }, body: { question: "What is middleware in Express.js?" } };
  const res = {
    status(code) { this.code = code; return this; },
    json(data) {
      if (this.code) {
        console.error(data.message);
        process.exitCode = 1;
      } else {
        console.log("Groq Learn More passed:", data.title, data.explanation.slice(0, 200));
      }
    }
  };
  generateConceptExplanation(req, res).catch(() => {
    console.error("Learn More verification failed.");
    process.exitCode = 1;
  });
}
