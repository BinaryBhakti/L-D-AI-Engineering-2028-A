# Week 2 assignment submission

| Assignment | Code | Evidence |
| --- | --- | --- |
| [01 Study plan generator](../../assignments/week-2/01-personalized-study-plan.md) | Extension of [StudyPilot](../../level3/study-pilot-ai/README.md), as the assignment asks | [requests](evidence/01-http.jsonl), [preview](evidence/01-preview.png), [stale preview](evidence/01-stale.png), [saved](evidence/01-saved.png) |
| [02 Interview preparation](../../assignments/week-2/02-ai-interview-preparation.md) | [02-interview-prep](02-interview-prep) | [requests](evidence/02-03-http.jsonl), [live answers](evidence/live-gemini.txt), [saved feedback](evidence/02-review.png) |
| [03 Project reviewer](../../assignments/week-2/03-ai-project-reviewer.md) | [03-project-reviewer](03-project-reviewer) | [requests](evidence/02-03-http.jsonl), [live answers](evidence/live-gemini.txt), [draft](evidence/03-draft.png), [approved](evidence/03-approved.png) |

Assignments 02 and 03 are separate modules with their own models, prompts, service, controllers and routes. They share one Express server, one React client and the helpers in `lib/`.

## Run 02 and 03

Needs Node.js 22 or newer and MongoDB. Any MongoDB works, for example `docker run -d -p 27017:27017 mongo:8`.

```sh
npm ci
cp .env.example .env   # set GEMINI_API_KEY, GEMINI_MODEL and MONGO_URI
npm start              # API on http://127.0.0.1:3002
npm run client         # second terminal, UI on http://localhost:5174
```

For Assignment 01, follow the StudyPilot README. Its new code is in `server/controllers/planPreview.js`, `server/services/planDays.js` and `client/src/pages/PlanPreview.jsx`.

## API

| Request | Body | Success |
| --- | --- | --- |
| `POST /api/profiles` | `{"role":"Frontend Developer","experienceLevel":"Intermediate","topics":["React"]}` | 201 |
| `GET /api/profiles` | | 200 |
| `POST /api/practice/generate` | `{"profileId":"...","questionCount":5}` | 201 |
| `POST /api/practice/review` | `{"profileId":"...","question":"Explain closures","answer":"..."}` | 201 |
| `GET /api/profiles/:id/reviews` | | 200 |
| `POST /api/rubrics` | `{"title":"...","assignmentInstructions":"...","criteria":[{"name":"...","description":"..."}]}` | 201 |
| `GET /api/rubrics` | (added so the submission form can list rubrics) | 200 |
| `POST /api/submissions` | `{"rubricId":"...","projectName":"...","summary":"...","codeExcerpt":"..."}` | 201 |
| `GET /api/submissions` | | 200 |
| `POST /api/submissions/:id/reviews` | | 201 |
| `GET /api/submissions/:id/reviews` | | 200 |
| `PATCH /api/reviews/:id/approve` | `{"finalFeedback":"..."}` | 200 |

Errors use `{"error":"..."}`: 400 invalid input, 404 missing record, 409 already approved, 502 model failure, empty reply or no reply within 60 seconds, 500 database failure.

## Verification

- `npm test` covers the API acceptance scenarios against a real temporary MongoDB, which is downloaded on the first run. The model is scripted here, so these tests and the `.jsonl` files prove the application logic and what is sent to the model.
- `npm run verify:live` sends the scenarios that need a real model to a running server and prints the answers: Beginner against Advanced questions, correct and incorrect answers, and instruction overrides. It creates records in your database and waits between calls because the free tier allows 15 requests a minute.
- On 2026-12-14 these scenarios ran against `gemini-3.5-flash-lite`: [live answers](evidence/live-gemini.txt). The evaluator and the reviewer both ignored the override attempts, and the summary-only review reported missing evidence instead of inventing code. The screenshots also show real Gemini output.

## What the model does and what the code enforces

| The model writes | JavaScript and MongoDB decide |
| --- | --- |
| Plan text | Day count, hour budget, the 30-day limit, stale previews, and whether anything is saved |
| Questions and feedback text | Profile lookup, question count range, and saving only non-empty replies |
| Draft review text | Rubric lookup, draft and approved states, and the single approval |

- **A prompt cannot enforce a hard limit.** The model may ignore "respect 7.5 hours". The date and version checks run in code, so they hold whatever the model writes. The time split inside a plan still needs the student's review.
- **Injection.** Candidate answers and submissions are sent as JSON in the user message and never enter the system prompt. This lowers the risk but does not remove it, which is why an instructor approves every review.
- **A saved review is not chat memory.** Reviews are stored for the student to read. No earlier review is sent to the model.

## Limits

- No authentication. Run it locally with synthetic data.
- Each review can be approved once. A submission can have several drafts, and each can be approved.
- Approval writes two documents without a transaction. The submission is updated first, so a failed approval can be retried.
- Skipped bonuses: idempotency key for plan confirmation, and the rubric selector.
