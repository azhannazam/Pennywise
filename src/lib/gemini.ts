// Shared Google Gemini call used by the AI chatbot and AI feedback.
//
// The model is configurable with GEMINI_MODEL. The default, "gemini-flash-lite-latest"
// (the Flash-Lite model has the most generous free daily limit),
// is Google's alias that always points at the current Flash-Lite model, so the app
// keeps working when Google retires a specific version (that is what broke the
// old hard-coded "gemini-1.5-pro"). Check https://aistudio.google.com for the
// models and limits available on the free tier.
const DEFAULT_MODEL = "gemini-flash-lite-latest";
const TIMEOUT_MS = 50_000;

export class GeminiError extends Error {}

export async function generateText(prompt: string): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new GeminiError("GEMINI_API_KEY is not set in the .env file.");
  }
  const model = process.env.GEMINI_MODEL || DEFAULT_MODEL;

  let res: Response;
  try {
    res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          // Key in a header rather than the URL, so it doesn't end up in logs.
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
        }),
        cache: "no-store",
        // Give up before the hosting platform's time limit cuts the request off.
        signal: AbortSignal.timeout(TIMEOUT_MS),
      }
    );
  } catch (err) {
    const timedOut = err instanceof Error && err.name === "TimeoutError";
    console.error(`Gemini (${model}) request failed:`, err);
    throw new GeminiError(
      timedOut
        ? "The AI took too long to answer. Please try again."
        : "Could not reach the AI service. Check your internet connection and try again."
    );
  }

  let result: any = null;
  try {
    result = await res.json();
  } catch (err) {
    // The timeout can also fire while the answer is still arriving.
    if (err instanceof Error && err.name === "TimeoutError") {
      throw new GeminiError("The AI took too long to answer. Please try again.");
    }
  }

  if (!res.ok) {
    const detail = result?.error?.message || `HTTP ${res.status}`;
    console.error(`Gemini (${model}) error:`, detail);
    if (res.status === 429) {
      throw new GeminiError(
        "The AI free usage limit has been reached. Please try again later."
      );
    }
    const reason: string = (result?.error?.details ?? [])
      .map((d: { reason?: string }) => d?.reason ?? "")
      .join(" ");
    if (reason.includes("API_KEY") || /api key/i.test(detail)) {
      throw new GeminiError(
        "The GEMINI_API_KEY in .env is not valid. Create a new key at https://aistudio.google.com/apikey."
      );
    }
    if (res.status === 403) {
      throw new GeminiError(
        "This Gemini API key is not allowed to use the API. Check the key at https://aistudio.google.com/apikey."
      );
    }
    if (res.status === 404) {
      throw new GeminiError(
        `The AI model "${model}" is not available. Set GEMINI_MODEL in .env to a current model.`
      );
    }
    throw new GeminiError("The AI service returned an error. Please try again.");
  }

  const text: string | undefined = result?.candidates?.[0]?.content?.parts
    ?.map((p: { text?: string }) => p.text ?? "")
    .join("");
  if (!text) {
    throw new GeminiError("The AI did not return an answer. Please try again.");
  }
  return text;
}
