import "dotenv/config";
import { GoogleGenAI } from "@google/genai";
import { ChatGoogle } from "@langchain/google";
import { TavilySearch } from "@langchain/tavily";
import { agentHandler } from "./agent.js";
import { createApp } from "./app.js";
import { reply } from "./01-customer-support.js";
import { evaluate } from "./02-interview-evaluator.js";
import { careerInstructions } from "./03-career-research.js";
import { universityInstructions, universityTool } from "./04-university-helpdesk.js";
import { expenseInstructions, expenseTools } from "./05-expense-assistant.js";
import { shoppingInstructions, shoppingTools } from "./06-shopping-advisor.js";

const { GEMINI_API_KEY, GEMINI_MODEL, TAVILY_API_KEY, PORT = 3000 } = process.env;
if (!GEMINI_API_KEY?.trim() || !GEMINI_MODEL?.trim()) {
  throw new Error("Set GEMINI_API_KEY and GEMINI_MODEL before starting the server.");
}

const client = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
const model = new ChatGoogle({
  model: GEMINI_MODEL,
  apiKey: GEMINI_API_KEY,
  temperature: 0.2,
});
const search = TAVILY_API_KEY?.trim()
  ? new TavilySearch({ maxResults: 5, searchDepth: "basic", topic: "general" })
  : undefined;

const app = createApp({
  "/support/reply": reply(client, GEMINI_MODEL),
  "/interview/evaluate": evaluate(model),
  "/career/analyze": agentHandler(model, careerInstructions, search ? [search] : [], { requiresSearch: true }),
  "/helpdesk/chat": agentHandler(model, universityInstructions, [universityTool]),
  "/expenses/chat": agentHandler(model, expenseInstructions, expenseTools),
  "/shopping/chat": agentHandler(model,
    search ? shoppingInstructions : shoppingInstructions + " External search is unavailable. Disclose this for market queries.",
    search ? [...shoppingTools, search] : shoppingTools),
});

app.listen(PORT, "127.0.0.1", () => console.info(`Week 1 API listening on http://127.0.0.1:${PORT}`));
