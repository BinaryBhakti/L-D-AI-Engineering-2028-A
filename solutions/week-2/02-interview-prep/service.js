import { generateText } from "../lib/llm.js";
import { EVALUATOR_PROMPT, INTERVIEWER_PROMPT } from "./prompts.js";

const context = ({ role, experienceLevel, topics }) => ({ role, experienceLevel, topics });

export const generateQuestions = (model, profile, questionCount) =>
  generateText(model, INTERVIEWER_PROMPT, { ...context(profile), questionCount });

export const evaluateAnswer = (model, profile, question, answer) =>
  generateText(model, EVALUATOR_PROMPT, { ...context(profile), question, answer });
