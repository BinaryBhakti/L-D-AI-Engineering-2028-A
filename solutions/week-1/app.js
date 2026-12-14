import express from "express";
import { z } from "zod";
import { nonEmpty } from "./tools.js";

export const routes = {
  "/support/reply": z.object({
    customerName: nonEmpty,
    complaint: nonEmpty,
    tone: z.enum(["professional", "friendly", "apologetic"]),
  }),
  "/interview/evaluate": z.object({
    topic: nonEmpty, difficulty: nonEmpty, question: nonEmpty, candidateAnswer: nonEmpty,
  }),
  "/career/analyze": z.object({
    targetRole: nonEmpty, currentSkills: z.array(nonEmpty), experienceLevel: nonEmpty, location: nonEmpty,
  }),
  "/helpdesk/chat": z.object({ prompt: nonEmpty }),
  "/expenses/chat": z.object({ prompt: nonEmpty }),
  "/shopping/chat": z.object({ prompt: nonEmpty }),
};

export function createApp(handlers) {
  const app = express();
  app.use(express.json());
  for (const [path, schema] of Object.entries(routes)) {
    app.post(path, async (req, res) => {
      const result = schema.safeParse(req.body);
      if (!result.success) {
        return res.status(400).json({
          error: "Invalid request fields.",
          fields: result.error.issues.map((issue) => issue.path.join(".") || "body"),
        });
      }

      try {
        const response = await handlers[path](result.data);
        if (typeof response === "string" && response.trim()) {
          return res.json({ response: response.trim() });
        }
      } catch (error) {
        console.error(`[upstream] ${path} failed`, error.name, error.status ?? "");
      }
      return res.status(502).json({ error: "AI service failed to provide a reply." });
    });
  }

  app.use((error, _req, res, next) => {
    if (error.type === "entity.parse.failed") {
      return res.status(400).json({ error: "Invalid JSON." });
    }
    if (error.type === "entity.too.large") {
      return res.status(413).json({ error: "Request body is too large." });
    }
    return next(error);
  });
  return app;
}
