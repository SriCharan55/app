const { z } = require("zod");
const text = max => z.string().trim().min(1).max(max);
const id = z.string().regex(/^[a-f\d]{24}$/i);
const profile = z.object({
  role: text(120),
  experience: z.union([z.number(), text(3).regex(/^\d+$/).transform(Number)])
    .pipe(z.number().int().min(0).max(100)),
  topicsToFocus: text(1000),
});
const questions = z.array(z.object({ question: text(3000), answer: text(20000) })).min(1).max(20);
module.exports = { z, text, id, profile, questions };
