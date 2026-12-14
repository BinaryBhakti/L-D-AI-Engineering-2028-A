import { generateText } from "../lib/llm.js";
import { reviewerPrompt } from "./prompts.js";

export const draftReview = (model, rubric, { projectName, summary, codeExcerpt }) =>
  generateText(model, reviewerPrompt(rubric), {
    projectName, summary, codeExcerpt: codeExcerpt || "No code was supplied.",
  });
