import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";

const newChat = () => ({ id: crypto.randomUUID(), title: "New chat", messages: [], draft: "", pending: false, error: "" });

async function ask(conversationId, prompt) {
  const res = await fetch("/api/tutor/chat", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ conversationId, prompt }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Request failed");
  return data.response;
}

function App() {
  const [chats, setChats] = useState(() => [newChat()]);
  const [activeId, setActiveId] = useState(chats[0].id);
  const active = chats.find((chat) => chat.id === activeId);

  // Each chat owns its draft, loading and error state, so a late reply can only change the chat that asked.
  const update = (id, change) =>
    setChats((list) => list.map((chat) => (chat.id === id ? { ...chat, ...change(chat) } : chat)));

  function startChat() {
    const chat = newChat();
    setChats((list) => [chat, ...list]);
    setActiveId(chat.id);
  }

  async function send(event) {
    event.preventDefault();
    const { id, pending } = active;
    const prompt = active.draft.trim();
    if (!prompt || pending) return;
    update(id, () => ({ pending: true, error: "" }));
    try {
      const response = await ask(id, prompt);
      update(id, (chat) => ({
        title: chat.messages.length ? chat.title : prompt.slice(0, 40),
        messages: [...chat.messages, { role: "You", text: prompt }, { role: "Tutor", text: response }],
        draft: "",
        pending: false,
      }));
    } catch (error) {
      // The draft stays in the box so the student can retry.
      update(id, () => ({ pending: false, error: error.message }));
    }
  }

  return (
    <div className="layout">
      <nav aria-label="Chats">
        <button onClick={startChat}>New chat</button>
        {chats.map((chat) => (
          <button key={chat.id} className="chat" aria-current={chat.id === activeId ? "true" : undefined} onClick={() => setActiveId(chat.id)}>
            {chat.title}{chat.pending && " …"}
          </button>
        ))}
        <small>This list disappears when you refresh the page.</small>
      </nav>
      <main>
        <h1>{active.title}</h1>
        <small>Conversation ID: {active.id}</small>
        <div aria-live="polite">
          {!active.messages.length && <p>Ask a programming question to start.</p>}
          {active.messages.map((message, index) => (
            <article key={index}><strong>{message.role}</strong><p>{message.text}</p></article>
          ))}
          {active.pending && <p>The tutor is thinking…</p>}
        </div>
        {active.error && <p role="alert">{active.error}</p>}
        <form onSubmit={send}>
          <label>Your question
            <textarea required maxLength={10000} disabled={active.pending} value={active.draft}
              onChange={(event) => { const draft = event.target.value; update(active.id, () => ({ draft })); }} />
          </label>
          <button disabled={active.pending || !active.draft.trim()}>Send</button>
        </form>
      </main>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
