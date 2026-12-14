// Stage 2, teaching only: one array ignores the conversation ID, so every chat reads every other chat.
export function arrayMemory() {
  const messages = [];
  return {
    getHistory: () => [...messages],
    saveTurn(_id, prompt, answer) {
      messages.push({ role: "user", content: prompt }, { role: "assistant", content: answer });
    },
    clear() { messages.length = 0; },
  };
}
