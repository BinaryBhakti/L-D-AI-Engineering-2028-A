// Stage 3: one history per conversation ID. It is lost on restart and grows without a limit.
export function mapMemory() {
  const conversations = new Map();
  return {
    getHistory: (id) => [...conversations.get(id) ?? []],
    saveTurn(id, prompt, answer) {
      if (!conversations.has(id)) conversations.set(id, []);
      conversations.get(id).push({ role: "user", content: prompt }, { role: "assistant", content: answer });
    },
    clear(id) { conversations.delete(id); },
  };
}
