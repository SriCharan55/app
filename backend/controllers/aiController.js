const { GoogleGenAI } = require("@google/genai");
const { conceptExplainPrompt, questionAnswerPrompt } = require("../utils/prompts");
const { z, profile, questions, text } = require("../validation");
const { createCache, connectCache } = require("../cache");

const cached = createCache(connectCache(process.env.REDIS_URL));
const groq = require("../groq");
const useGroq = Boolean(process.env.GROQ_API_KEY?.trim());
const model = useGroq ? groq.model : process.env.GEMINI_MODEL || "gemini-2.5-pro";
const explanation = z.object({ title: text(500), explanation: text(30000) });

async function respond(req, res, prompt, schema, ttl, fresh = false, isList = false) {
  const generate = async () => {
    if (useGroq) return groq.generateGroq(prompt, isList);
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const response = await ai.models.generateContent({
      model, contents: prompt,
      config: { responseMimeType: "application/json", httpOptions: { timeout: 60000 } }
    });
    return JSON.parse(response.text);
  };
  try {
    const data = fresh ? schema.parse(await generate())
      : await cached([req.user.id, useGroq ? "groq" : "gemini", model, prompt], ttl, schema, generate);
    return res.json(data);
  } catch (err) {
    console.warn("Generation failed", useGroq ? "groq" : "gemini", err.name, err.status);
    if (err.status === 429) {
      return res.status(429).json({ message: "AI request limit reached. Please try again later." });
    }
    res.status(503).json({ message: "AI is temporarily unavailable. Please try again." });
  }
}

exports.generateInterviewQuestions = (req, res) => {
  const { role, experience, topicsToFocus, numberOfQuestions, fresh } = profile.extend({
    numberOfQuestions: z.number().int().min(1).max(20), fresh: z.boolean().optional(),
  }).parse(req.body);
  const prompt = questionAnswerPrompt(role, experience, topicsToFocus, numberOfQuestions, useGroq);
  return respond(req, res, prompt, questions.length(numberOfQuestions), 86400, fresh, true);
};

exports.generateConceptExplanation = (req, res) => {
  const question = text(3000).parse(req.body?.question);
  return respond(req, res, conceptExplainPrompt(question), explanation, 604800);
};
