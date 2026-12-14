# Week 3 assignment submission

One coding tutor, built in four labeled memory stages. `MEMORY` in `.env` selects the stage, so each milestone can be run on its own.

| Assignment | Code | Evidence |
| --- | --- | --- |
| [01 Memory-enabled tutor](../../assignments/week-3/01-memory-enabled-tutor.md) | [stateless](memory/1-stateless.js), [array](memory/2-array.js), [map](memory/3-map.js) | [model inputs at each stage](evidence/01-model-inputs.txt), [requests](evidence/http-and-database.jsonl), [live answers](evidence/live-gemini.json) |
| [02 Multi-conversation UI](../../assignments/week-3/02-multi-chat-frontend.md) | [client/main.jsx](client/main.jsx) | [chat A](evidence/02-chat-a.png), [chat B](evidence/02-chat-b.png), [chat B with a failed request](evidence/02-chat-b-error.png), [IDs sent](evidence/02-network-ids.json) |
| [03 Persistent history](../../assignments/week-3/03-persistent-conversation-memory.md) | [mongo](memory/4-mongo.js), [models.js](models.js) | [requests and database records](evidence/http-and-database.jsonl), [live answers](evidence/live-gemini.json) |

## Run

Needs Node.js 22 or newer.

```sh
npm ci
cp .env.example .env   # set GEMINI_API_KEY and GEMINI_MODEL
npm start              # API on http://127.0.0.1:3003
npm run client         # second terminal, UI on http://localhost:5175
```

- Assignments 01 and 02: set `MEMORY=map`. No database is needed. `stateless` and `array` show the earlier stages.
- Assignment 03: set `MEMORY=mongo` and `MONGO_URI`, for example with `docker run -d -p 27017:27017 mongo:8`.

## API

| Request | Result |
| --- | --- |
| `POST /api/tutor/chat` with `{"conversationId":"chat-1","prompt":"..."}` | 200 `{"conversationId":"chat-1","response":"..."}` |
| `DELETE /api/tutor/conversations/:id` | 204. The same ID then starts with an empty history |
| `GET /api/conversations` (mongo only) | 200, latest activity first |
| `GET /api/conversations/:id/messages` (mongo only) | 200 in chronological order, or 404 |

IDs need 1 to 100 letters, digits, hyphens or underscores. Errors: 400 invalid input, 502 model failure, empty reply or no reply within 60 seconds, 500 database failure.

## Verification

- `npm test` runs all four stages over HTTP with a real temporary MongoDB. It covers recall, isolation, clearing, failed turns, restart, write failure and a stopped database. `npm run trace` prints what the model receives at each in-memory stage.
- The UI was checked in Chrome: two turns with one ID, a reply that arrived after switching chats, a failed request and a page refresh.
- Those checks use a scripted model, as do the failed-request screenshot and the list of IDs sent. They prove which messages are sent to the model.
- On 2026-12-14 the stages ran against `gemini-3.5-flash-lite`: [live answers](evidence/live-gemini.json). Stateless forgot the language at once. Map recalled it, kept chats A and B apart, and forgot it after a server restart. MongoDB still recalled it after the restart. The chat A and chat B screenshots show real Gemini output.

## How memory works

1. The LLM keeps nothing between calls. The server sends the system prompt, the stored messages for that ID, then the new question.
2. The question and answer are stored only after a successful reply. The question therefore appears once in the model input, and a failed turn changes nothing.
3. In MongoDB, history is read by `conversationId`, sorted by `createdAt` and `_id`, then reduced to `role` and `content`.

React state, server memory and model input are three separate things. Refreshing the page clears the chat list, but the server still holds the history for each ID.

## Limits

- **An ID is not a login.** Anyone who knows or guesses an ID can read or clear that chat, and `GET /api/conversations` lists them all.
- **Map memory is lost on restart.** It lives in the process.
- **History grows without a limit,** so long chats cost more and eventually exceed the model's context.
- **Concurrent turns** in one conversation can read the same history and be stored out of order. The UI blocks this within one chat; the API does not.
- **MongoDB writes are not atomic.** If the message write fails after the conversation upsert, the API returns 500 but the conversation may exist without that turn.
- Skipped bonuses: deleting a chat from the UI, and reopening saved chats after a refresh.
