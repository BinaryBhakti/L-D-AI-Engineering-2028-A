import { ChatGoogle } from "@langchain/google";
import { fail } from "./http.js";

export function createModel({ GEMINI_API_KEY, GEMINI_MODEL }) {
  if (!GEMINI_API_KEY?.trim() || !GEMINI_MODEL?.trim()) throw new Error("Set GEMINI_API_KEY and GEMINI_MODEL in .env");
  return new ChatGoogle({ model: GEMINI_MODEL, apiKey: GEMINI_API_KEY, temperature: 0.2 });
}

// The data is sent as JSON in the user message, so stored fields stay separate from the system rules.
export async function generateText(model, system, data) {
  let answer;
  try {
    answer = (await model.invoke([
      { role: "system", content: system },
      { role: "user", content: JSON.stringify(data) },
    ], { signal: AbortSignal.timeout(60_000) })).text?.trim();
  } catch (error) {
    console.error("[model]", error.name);
  }
  return answer || fail(502, "AI service failed to provide a reply.");
}
