// Prints what the model receives for the same four synthetic requests at each in-memory stage. No API key needed.
import { once } from "node:events";
import { createApp } from "./app.js";
import { statelessMemory } from "./memory/1-stateless.js";
import { arrayMemory } from "./memory/2-array.js";
import { mapMemory } from "./memory/3-map.js";

const requests = [
  ["chat-a", "My preferred language is JavaScript."],
  ["chat-b", "My preferred language is Python."],
  ["chat-a", "Which language do I prefer?"],
  ["chat-b", "Which language do I prefer?"],
];

for (const [stage, memory] of Object.entries({ stateless: statelessMemory(), array: arrayMemory(), map: mapMemory() })) {
  console.log(`\n=== ${stage}`);
  let received;
  const model = { invoke: async (messages) => { received = messages; return { text: "Noted." }; } };
  const server = createApp(model, memory).listen(0, "127.0.0.1");
  await once(server, "listening");
  for (const [conversationId, prompt] of requests) {
    await fetch(`http://127.0.0.1:${server.address().port}/api/tutor/chat`, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ conversationId, prompt }),
    });
    console.log(`${conversationId} -> model input`);
    for (const { role, content } of received) console.log(`    ${role}: ${role === "system" ? "<tutor prompt>" : content}`);
  }
  server.close();
}
