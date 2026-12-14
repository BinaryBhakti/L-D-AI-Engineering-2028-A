import express from "express";
import { chat, checkId, clearConversation, listConversations, listMessages } from "./controllers.js";

export function createApp(model, memory, { persistent = false } = {}) {
  const app = express();
  app.use(express.json());
  app.post("/api/tutor/chat", chat(model, memory));
  app.delete("/api/tutor/conversations/:id", checkId, clearConversation(memory));
  if (persistent) {
    app.get("/api/conversations", listConversations);
    app.get("/api/conversations/:id/messages", checkId, listMessages(memory));
  }
  app.use((_req, res) => res.status(404).json({ error: "Route not found" }));
  app.use((error, _req, res, _next) => {
    // The Express JSON parser sets expose for messages that are safe to return.
    if (error.expose) return res.status(error.status).json({ error: error.message });
    console.error("[server]", error.name);
    res.status(500).json({ error: "Server error" });
  });
  return app;
}
