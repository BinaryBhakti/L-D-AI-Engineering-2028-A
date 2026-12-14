import { ChatGoogle } from "@langchain/google";

export function createModel({ GEMINI_API_KEY, GEMINI_MODEL }) {
  if (!GEMINI_API_KEY?.trim() || !GEMINI_MODEL?.trim()) throw new Error("Set GEMINI_API_KEY and GEMINI_MODEL in .env");
  return new ChatGoogle({ model: GEMINI_MODEL, apiKey: GEMINI_API_KEY, temperature: 0.2 });
}
