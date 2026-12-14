# Week 1 assignment submission

Six independent assignment entry files share one Express server. Run the commands from this directory with Node.js 22 or newer.

```sh
npm ci
cp .env.example .env
```

Set `GEMINI_API_KEY` and `GEMINI_MODEL` in `.env`. Choose a Gemini model available to your account with function calling. Set `TAVILY_API_KEY` for career research and shopping comparisons. Start the API with `npm start`. The default address is `http://127.0.0.1:3000`.

| Assignment | POST endpoint | JSON request example | Local evidence |
| --- | --- | --- | --- |
| Customer Support | `/support/reply` | `{"customerName":"Sample Customer","complaint":"My order arrived damaged.","tone":"professional"}` | [7 requests](evidence/01.png) |
| Interview Feedback | `/interview/evaluate` | `{"topic":"JavaScript","difficulty":"beginner","question":"What is a closure?","candidateAnswer":"A function retaining access to its lexical environment."}` | [6 requests](evidence/02.png) |
| Career Research | `/career/analyze` | `{"targetRole":"Backend Developer","currentSkills":["Node.js"],"experienceLevel":"Entry level","location":"India"}` | [6 requests](evidence/03.png) |
| University Helpdesk | `/helpdesk/chat` | `{"prompt":"When are exams and fees due?"}` | [6 requests](evidence/04.png) |
| Smart Expense Assistant | `/expenses/chat` | `{"prompt":"Can I spend another INR 8,000?"}` | [7 requests](evidence/05.png) |
| Shopping Advisor | `/shopping/chat` | `{"prompt":"Which in-stock 16 GB laptop costs at most INR 60,000?"}` | [7 requests](evidence/06.png) |

Send requests with `Content-Type: application/json`. All string fields are required and non-blank. Support accepts `professional`, `friendly`, and `apologetic`. Career accepts an empty `currentSkills` array. Successful responses use `{"response":"..."}`. Invalid input returns 400, and failed or blank Gemini replies return 502. Career research can return a text disclosure when search evidence is unavailable.

```sh
curl -sS http://127.0.0.1:3000/helpdesk/chat \
  -H 'Content-Type: application/json' \
  -d '{"prompt":"When are exams and fees due?"}'
```

## Verification

- Run `npm test` for 39 HTTP scenarios, error handling and the product filter schema. The screenshots record actual localhost responses from these tests with scripted model and search replies. The university, expense, and catalogue callbacks execute inside LangChain and are asserted against the starter data. [Captured terminal log](evidence/tool-executions.txt)
- Run `npm run verify:live` while the configured server is running. It sends the same synthetic requests to the live providers, checks response status and basic content, and prints request and response pairs. It waits between requests because the Gemini free tier allows 15 a minute, so a run takes about seven minutes. Allow for model variation and provider quotas. Review the server terminal for tool executions and manually review answers against the [original acceptance criteria](../../assignments/week-1/README.md). On 2026-12-14 all 39 scenarios passed against `gemini-3.5-flash-lite` and Tavily: [live responses](evidence/live-gemini.jsonl). The first live run found that the model asked for the category `laptops` while the catalogue uses `laptop`, so the product filter now lists its allowed categories.
- The [architecture guide](../../../docs/architecture.html) covers routing, tool boundaries, privacy, and cost.
