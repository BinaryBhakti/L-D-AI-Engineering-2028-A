# StudyPilot AI — Class 3 starter

A single-user classroom MERN study planner. React + Vite, Express, Mongoose and MongoDB Atlas. No AI logic or fake AI responses are implemented.

## Run locally (Node 20+)
1. In MongoDB Atlas, create a cluster and database user, allow your current IP, and copy the driver connection URI.
2. In server, copy .env.example to .env and set MONGO_URI with your actual credentials and database name.
3. Terminal 1: cd server, npm install, npm run dev.
4. Terminal 2: cd client, npm install, npm run dev.
5. Open http://localhost:5173. Vite proxies /api to port 5000. If you change ports, update the proxy and CLIENT_ORIGIN.

Never commit .env. No authentication is implemented: run locally with your own database, not as a shared public deployment.

## Working features
- Dashboard counts, progress and upcoming deadlines
- Create, edit, complete, reopen and delete study goals
- Create, read, edit and delete manual plans; mark individual tasks complete
- Goals with associated plans cannot be deleted until plans are removed
- Assistant interface with loading and error states

## API
GET/POST /api/goals; PATCH/DELETE /api/goals/:id
GET/POST /api/plans; GET/PATCH/DELETE /api/plans/:id
POST /api/plans/generate (body: goalId) — intentionally returns 501
POST /api/ai/chat (body: prompt) — intentionally returns 501

## Week 2 Assignment 01: AI plan preview and confirmation
- POST /api/plans/preview (body: goalId) returns days, availableHours, goalVersion and generatedPlan. It never writes to MongoDB.
- POST /api/plans/confirm (body: goalId, goalVersion, generatedPlan) saves the student-approved draft with source ai. It does not call Gemini.
- Errors: 400 malformed input or unusable deadline, 404 unknown goal, 409 goal edited after the preview, 502 model failure or empty output, 500 database failure.
- Open Plans, pick a goal under "AI study plan", then preview, regenerate, edit and save.
- Run the tests with `npm test` in server. They use a temporary MongoDB and a scripted model, so no Gemini key is needed.

Explanation and evidence: [solutions/week-2](../../solutions/week-2/README.md).

## Live coding boundaries
server/controllers/ai.js contains the two TODO handlers. Add Gemini and LangChain dependencies, create a reusable LLM service, build prompts, generate a plan and persist it with source ai. Chat should return an object with response text. Plan generation should return the saved plan. The UI is already wired to both endpoints.
Class 4: conversation memory, context retrieval and tools. Do not add them in Class 3.

## Manual smoke test
Start both servers; create a goal with two topics, create a manual plan with two tasks, mark one done and refresh; verify progress persists. Edit the goal and plan. Verify deleting a referenced goal returns 409. Delete the plan, then the goal. Verify the two AI buttons show their explicit 501 TODO messages.
