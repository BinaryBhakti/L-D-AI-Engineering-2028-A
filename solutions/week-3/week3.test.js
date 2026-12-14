import assert from "node:assert/strict";
import { once } from "node:events";
import { after, before, beforeEach, test } from "node:test";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import { createApp } from "./app.js";
import { statelessMemory } from "./memory/1-stateless.js";
import { arrayMemory } from "./memory/2-array.js";
import { mapMemory } from "./memory/3-map.js";
import { mongoMemory } from "./memory/4-mongo.js";
import { Conversation, Message } from "./models.js";

let mongo, inputs, reply;
const model = { invoke: async (messages) => { inputs.push(messages); return { text: reply() }; } };
const connect = () => mongoose.connect(mongo.getUri(), { serverSelectionTimeoutMS: 500 });

before(async () => { mongo = await MongoMemoryServer.create(); await connect(); });
beforeEach(() => { inputs = []; reply = () => `Reply ${inputs.length}`; });
after(async () => { await mongoose.disconnect(); await mongo.stop(); });

async function start(t, memory, options) {
  const server = createApp(model, memory, options).listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  return async (scenario, method, path, body, status) => {
    const res = await fetch(`http://127.0.0.1:${server.address().port}/api${path}`, {
      method, headers: { "content-type": "application/json" }, body: body && JSON.stringify(body),
    });
    const data = res.status === 204 ? null : await res.json();
    console.log("HTTP_EVIDENCE " + JSON.stringify({
      test: t.name, scenario, request: `${method} /api${path}`, body, status: res.status, response: data,
    }));
    assert.equal(res.status, status, scenario);
    return data;
  };
}
// What the model saw on its latest call, without the system prompt.
const seen = () => inputs.at(-1).slice(1).map(({ role, content }) => `${role}: ${content}`);

test("stage 1, stateless: a follow-up arrives without history", async (t) => {
  const send = await start(t, statelessMemory());
  await send("State a fact", "POST", "/tutor/chat", { conversationId: "a", prompt: "I prefer JavaScript." }, 200);
  await send("Follow up", "POST", "/tutor/chat", { conversationId: "a", prompt: "Which language?" }, 200);
  assert.deepEqual(seen(), ["user: Which language?"]);
});

test("stage 2, array: chat B leaks into chat A", async (t) => {
  const send = await start(t, arrayMemory());
  await send("Chat B fact", "POST", "/tutor/chat", { conversationId: "b", prompt: "I prefer Python." }, 200);
  await send("Chat A question", "POST", "/tutor/chat", { conversationId: "a", prompt: "Which language?" }, 200);
  assert.deepEqual(seen(), ["user: I prefer Python.", "assistant: Reply 1", "user: Which language?"]);
});

// The Map and MongoDB stages must behave the same within one server lifetime.
for (const [name, createMemory] of [["stage 3, map", mapMemory], ["stage 4, mongo", mongoMemory]]) {
  test(`${name}: recall, isolation, clearing and failures`, async (t) => {
    const send = await start(t, createMemory());
    const ask = (scenario, conversationId, prompt, status = 200) =>
      send(scenario, "POST", "/tutor/chat", { conversationId, prompt }, status);

    assert.deepEqual(await ask("Chat A fact", "a", "I prefer JavaScript."), { conversationId: "a", response: "Reply 1" });
    await ask("Chat B fact", "b", "I prefer Python.");
    await ask("Chat A recall", "a", "Which language?");
    assert.equal(inputs.at(-1)[0].role, "system");
    assert.deepEqual(seen(), ["user: I prefer JavaScript.", "assistant: Reply 1", "user: Which language?"]);
    await ask("Chat B recall", "b", "Which language?");
    assert.deepEqual(seen(), ["user: I prefer Python.", "assistant: Reply 2", "user: Which language?"]);

    await send("Clear chat A", "DELETE", "/tutor/conversations/a", undefined, 204);
    await ask("Chat A after clearing", "a", "Simplify that.");
    assert.deepEqual(seen(), ["user: Simplify that."]);

    const { length } = inputs;
    await ask("Missing ID", undefined, "Hello", 400);
    await ask("Invalid ID", "../a b", "Hello", 400);
    await ask("ID over 100 characters", "x".repeat(101), "Hello", 400);
    await ask("Empty prompt", "b", "  ", 400);
    await send("Clear invalid ID", "DELETE", "/tutor/conversations/a%20b", undefined, 400);
    assert.equal(inputs.length, length, "invalid input never reaches the model");

    reply = () => { throw new Error("private provider detail"); };
    assert.doesNotMatch(JSON.stringify(await ask("Provider failure", "b", "Lost question", 502)), /private/);
    reply = () => " ";
    await ask("Empty reply", "b", "Lost question", 502);
    reply = () => "Recovered";
    await ask("Chat B after failures", "b", "Still there?");
    assert.deepEqual(seen(), [
      "user: I prefer Python.", "assistant: Reply 2", "user: Which language?", "assistant: Reply 4", "user: Still there?",
    ]);
  });
}

test("stage 3, map: a new process starts empty", async (t) => {
  await (await start(t, mapMemory()))("Before restart", "POST", "/tutor/chat", { conversationId: "a", prompt: "I prefer Go." }, 200);
  await (await start(t, mapMemory()))("After restart", "POST", "/tutor/chat", { conversationId: "a", prompt: "Which language?" }, 200);
  assert.deepEqual(seen(), ["user: Which language?"]);
});

test("stage 4, mongo: restart, list and history endpoints", async (t) => {
  await mongoose.connection.dropDatabase();
  let send = await start(t, mongoMemory(), { persistent: true });
  const longPrompt = "I prefer Rust. " + "x".repeat(200);
  await send("First turn", "POST", "/tutor/chat", { conversationId: "old", prompt: longPrompt }, 200);
  assert.deepEqual([await Conversation.countDocuments(), await Message.countDocuments()], [1, 2]);
  await send("Other conversation", "POST", "/tutor/chat", { conversationId: "new", prompt: "Hello" }, 200);

  await mongoose.disconnect();
  await connect();
  send = await start(t, mongoMemory(), { persistent: true });
  await send("Second turn after restart", "POST", "/tutor/chat", { conversationId: "old", prompt: "Which language?" }, 200);
  assert.deepEqual(seen(), [`user: ${longPrompt}`, "assistant: Reply 1", "user: Which language?"]);
  assert.deepEqual([await Conversation.countDocuments(), await Message.countDocuments({ conversationId: "old" })], [2, 4]);

  const calls = inputs.length;
  const list = await send("List, latest first", "GET", "/conversations", undefined, 200);
  assert.deepEqual(list.map(({ id, title }) => [id, title]), [["old", longPrompt.slice(0, 100)], ["new", "Hello"]]);
  assert.deepEqual(Object.keys(list[0]), ["id", "title", "updatedAt"]);
  assert.deepEqual(await send("Read messages", "GET", "/conversations/old/messages", undefined, 200), {
    conversationId: "old",
    messages: [
      { role: "user", content: longPrompt }, { role: "assistant", content: "Reply 1" },
      { role: "user", content: "Which language?" }, { role: "assistant", content: "Reply 3" },
    ],
  });
  await send("Unknown conversation", "GET", "/conversations/unknown/messages", undefined, 404);
  await send("Invalid conversation ID", "GET", "/conversations/a%20b/messages", undefined, 400);
  assert.equal(inputs.length, calls, "history endpoints never call the model");
  console.log("DB_EVIDENCE " + JSON.stringify({
    conversations: await Conversation.find().lean(), messages: await Message.find().sort({ createdAt: 1, _id: 1 }).lean(),
  }));

  // A failed write must not be reported as a successful answer.
  t.mock.method(Message, "insertMany", async () => { throw new Error("write failed"); });
  await send("Write fails after generation", "POST", "/tutor/chat", { conversationId: "old", prompt: "Hello" }, 500);
  assert.equal(await Message.countDocuments({ conversationId: "old" }), 4);
});

// Last, because it stops the database.
test("stage 4, mongo: database unavailable", async (t) => {
  const send = await start(t, mongoMemory(), { persistent: true });
  await mongo.stop();
  await send("Chat without a database", "POST", "/tutor/chat", { conversationId: "a", prompt: "Hello" }, 500);
  await send("List without a database", "GET", "/conversations", undefined, 500);
  assert.equal(inputs.length, 0);
});
