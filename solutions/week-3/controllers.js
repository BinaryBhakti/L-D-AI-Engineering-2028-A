import { Conversation } from "./models.js";
import { TUTOR_PROMPT } from "./prompt.js";

const MAX_PROMPT = 10_000;
const validId = (id) => typeof id === "string" && /^[A-Za-z0-9_-]{1,100}$/.test(id);

export function checkId(req, res, next) {
  if (validId(req.params.id)) return next();
  res.status(400).json({ error: "Invalid conversation ID." });
}

// Memory errors reach the app error handler as 500. Only model problems return 502.
export const chat = (model, memory) => async (req, res) => {
  const { conversationId } = req.body ?? {};
  const prompt = typeof req.body?.prompt === "string" ? req.body.prompt.trim() : "";
  if (!validId(conversationId)) {
    return res.status(400).json({ error: "conversationId needs 1 to 100 letters, digits, hyphens or underscores." });
  }
  if (!prompt || prompt.length > MAX_PROMPT) {
    return res.status(400).json({ error: `prompt needs 1 to ${MAX_PROMPT} characters.` });
  }

  const messages = [
    { role: "system", content: TUTOR_PROMPT },
    ...await memory.getHistory(conversationId),
    { role: "user", content: prompt },
  ];

  let response;
  try {
    response = (await model.invoke(messages, { signal: AbortSignal.timeout(60_000) })).text?.trim();
  } catch (error) {
    console.error("[model]", error.name);
  }
  if (!response) return res.status(502).json({ error: "AI service failed to provide a reply." });

  // Saved only now, so a failed turn never changes the history.
  await memory.saveTurn(conversationId, prompt, response);
  res.json({ conversationId, response });
};

export const clearConversation = (memory) => async (req, res) => {
  await memory.clear(req.params.id);
  res.status(204).end();
};

export async function listConversations(_req, res) {
  const conversations = await Conversation.find().sort({ updatedAt: -1 }).lean();
  res.json(conversations.map(({ _id, title, updatedAt }) => ({ id: _id, title, updatedAt })));
}

export const listMessages = (memory) => async (req, res) => {
  const { id } = req.params;
  if (!await Conversation.exists({ _id: id })) return res.status(404).json({ error: "Conversation not found." });
  res.json({ conversationId: id, messages: await memory.getHistory(id) });
};
