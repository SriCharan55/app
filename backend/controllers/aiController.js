const { GoogleGenAI } = require("@google/genai");
const { conceptExplainPrompt, questionAnswerPrompt } = require("../utils/prompts");
const { z, profile, questions, text } = require("../validation");
const { createCache, connectCache } = require("../cache");

const cached = createCache(connectCache(process.env.REDIS_URL));
const model = process.env.GEMINI_MODEL || "gemini-2.5-pro";
const explanation = z.object({ title: text(500), explanation: text(30000) });

async function respond(req, res, prompt, schema, ttl, fresh = false) {
  const generate = async () => {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const response = await ai.models.generateContent({
      model, contents: prompt,
      config: { responseMimeType: "application/json", httpOptions: { timeout: 60000 } }
    });
    return JSON.parse(response.text);
  };
  try {
    const data = fresh ? schema.parse(await generate())
      : await cached([req.user.id, model, prompt], ttl, schema, generate);
    res.json(data);
  } catch (err) {
    console.warn("Generation failed", err.name, err.status);
    res.status(503).json({ message: "AI is temporarily unavailable. Please try again." });
  }
}

exports.generateInterviewQuestions = (req, res) => {
  const { role, experience, topicsToFocus, numberOfQuestions, fresh } = profile.extend({
    numberOfQuestions: z.number().int().min(1).max(20), fresh: z.boolean().optional(),
  }).parse(req.body);
  const prompt = questionAnswerPrompt(role, experience, topicsToFocus, numberOfQuestions);
  return respond(req, res, prompt, questions.length(numberOfQuestions), 86400, fresh);
};

exports.generateConceptExplanation = (req, res) => {
  const question = text(3000).parse(req.body?.question);
  return respond(req, res, conceptExplainPrompt(question), explanation, 604800);
};
