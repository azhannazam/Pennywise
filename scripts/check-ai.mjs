// Checks that the AI features (AI Feedback and the AI Chatbot) can reach Gemini.
//
//   npm run check:ai
//
// Reads GEMINI_API_KEY and GEMINI_MODEL from .env, sends one tiny test question and
// prints what went wrong if it fails. The key itself is never printed.

import dotenv from "dotenv";

// Same files Next.js reads; .env.local wins over .env.
dotenv.config({ path: [".env.local", ".env"] });

const key = process.env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL || "gemini-flash-lite-latest";

if (!key) {
  console.error(
    "GEMINI_API_KEY is not set.\n" +
      "1. Create a free key at https://aistudio.google.com/apikey\n" +
      "2. Add a line GEMINI_API_KEY=your-key to the .env (or .env.local) file in the project folder\n" +
      "3. Run npm run check:ai again"
  );
  process.exit(1);
}

console.log(`Testing Gemini model "${model}"...`);
try {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: "Reply with exactly: Pennywise AI is working" }] }],
      }),
      signal: AbortSignal.timeout(50_000),
    }
  );
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const msg = body?.error?.message ?? `HTTP ${res.status}`;
    console.error(`Gemini returned an error (${res.status}): ${msg}`);
    if (res.status === 400 && /api key/i.test(msg)) {
      console.error("-> The key is wrong. Copy it again from https://aistudio.google.com/apikey");
    } else if (res.status === 404) {
      console.error(`-> Model "${model}" doesn't exist. Remove GEMINI_MODEL from .env or set a current model.`);
    } else if (res.status === 429) {
      console.error("-> The free usage limit was reached. Wait a while and try again.");
    } else if (res.status === 403) {
      console.error("-> The key isn't allowed to use the Gemini API. Create a new key in AI Studio.");
    }
    process.exit(1);
  }
  const text = body?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("").trim();
  if (!text) {
    console.error("Gemini answered but sent no text. Try again, or try another GEMINI_MODEL.");
    process.exit(1);
  }
  console.log(`OK. Gemini answered: "${text}"`);
  console.log("AI Feedback and the AI Chatbot are ready to use.");
} catch (err) {
  console.error("Could not reach Gemini:", err?.message ?? err);
  console.error("-> Check your internet connection and try again.");
  process.exit(1);
}
