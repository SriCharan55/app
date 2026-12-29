const model = process.env.GROQ_MODEL?.trim() || "llama-3.3-70b-versatile";

async function generateGroq(prompt, isList = false) {
  const key = process.env.GROQ_API_KEY?.trim();
  if (!key || key.startsWith("AIza")) throw new Error("Expected a Groq API key");
  const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(60000),
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: isList
          ? 'Return a JSON object with a single "questions" property containing the requested array.'
          : 'Return a JSON object containing "title" and "explanation", both non-empty strings.' },
        { role: "user", content: prompt },
      ],
    }),
  });
  if (!response.ok) {
    throw Object.assign(new Error("Groq request failed"), { status: response.status });
  }
  const result = await response.json();
  const data = JSON.parse(result.choices[0].message.content);
  return isList ? data.questions : data;
}

module.exports = { model, generateGroq };
