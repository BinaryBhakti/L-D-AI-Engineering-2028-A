import { Conversation, Message } from "../models.js";

// Stage 4: the same interface backed by MongoDB, so history survives a restart.
export const mongoMemory = () => ({
  async getHistory(conversationId) {
    // ObjectIds break ties when both messages of a turn share a timestamp.
    const messages = await Message.find({ conversationId }).sort({ createdAt: 1, _id: 1 }).select("role content").lean();
    return messages.map(({ role, content }) => ({ role, content }));
  },

  // Not atomic: if insertMany fails, the conversation can exist without this turn.
  async saveTurn(conversationId, prompt, answer) {
    await Conversation.updateOne(
      { _id: conversationId }, { $setOnInsert: { title: prompt.slice(0, 100) } }, { upsert: true },
    );
    await Message.insertMany([
      { conversationId, role: "user", content: prompt },
      { conversationId, role: "assistant", content: answer },
    ]);
  },

  async clear(conversationId) {
    await Message.deleteMany({ conversationId });
    await Conversation.deleteOne({ _id: conversationId });
  },
});
