import { tool } from "langchain";
import { z } from "zod";

export const nonEmpty = z.string().trim().min(1);

export function loggedTool(name, description, schema, run) {
  return tool((input) => {
    const result = run(input);
    // Avoid recording free-form user text or tool arguments.
    console.info(`[tool] ${name} executed`);
    return result;
  }, { name, description, schema });
}
