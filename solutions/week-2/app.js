import express from "express";
import { errorHandler } from "./lib/http.js";
import interviewPrep from "./02-interview-prep/routes.js";
import projectReviewer from "./03-project-reviewer/routes.js";

export function createApp(model) {
  const app = express();
  app.locals.model = model;
  app.use(express.json());
  app.use("/api", interviewPrep, projectReviewer);
  app.use((_req, res) => res.status(404).json({ error: "Route not found" }));
  app.use(errorHandler);
  return app;
}
