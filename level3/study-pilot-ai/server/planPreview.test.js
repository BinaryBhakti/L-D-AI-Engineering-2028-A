import assert from "node:assert/strict";
import { test } from "node:test";
import { MongoMemoryServer } from "mongodb-memory-server";
import { planDays } from "./services/planDays.js";

const PORT = 8099;
const mongo = await MongoMemoryServer.create();
// Set before index.js loads: dotenv does not override existing variables.
Object.assign(process.env, { PORT, MONGO_URI: mongo.getUri("study-pilot-test"), GEMINI_API_KEY: "test" });
await import("./index.js");
const { llm } = await import("./services/llm.service.js");
const { default: StudyGoal } = await import("./models/StudyGoal.js");
const { default: StudyPlan } = await import("./models/StudyPlan.js");

let calls = [];
let model;
llm.invoke = async (messages) => {
  calls.push(messages);
  return model();
};

async function post(scenario, path, body, status) {
  const res = await fetch(`http://127.0.0.1:${PORT}/api/plans${path}`, {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
  });
  const data = await res.json();
  const plans = await StudyPlan.countDocuments();
  console.log("HTTP_EVIDENCE " + JSON.stringify({
    scenario, path: "/api/plans" + path, status: res.status, modelCalls: calls.length, savedPlans: plans,
    request: body.generatedPlan?.length > 500 ? { ...body, generatedPlan: `<${body.generatedPlan.length} chars>` } : body,
    body: data,
  }));
  assert.equal(res.status, status, scenario);
  return data;
}

const inDays = (n) => new Date(Date.now() + n * 86_400_000);
const goalWith = (deadline) => StudyGoal.create({
  subject: "React", topics: ["Hooks", "Routing", "Redux"], deadline, hoursPerDay: 1.5, proficiency: "Beginner",
});

test("calendar days are inclusive, in UTC, and independent of the time of day", () => {
  const now = new Date("2026-12-14T23:59:00Z");
  assert.equal(planDays("2026-12-18T00:00:00Z", now), 5);
  assert.equal(planDays("2026-12-14T00:00:00Z", now), 1);
  assert.equal(planDays("2026-12-13T23:00:00Z", now), 0);
  assert.equal(planDays("2027-01-12T00:00:00Z", now), 30);
});

test("preview, regenerate, confirm", async () => {
  const goal = await goalWith(inDays(4));
  const goalId = goal.id;
  model = () => ({ text: "Day 1: Hooks" });
  const preview = await post("Deadline in four days", "/preview", { goalId }, 200);
  assert.deepEqual(preview, {
    goalId, days: 5, availableHours: 7.5, goalVersion: goal.updatedAt.toISOString(), generatedPlan: "Day 1: Hooks",
  });
  assert.equal(calls[0][0].role, "system");
  assert.match(calls[0][1].content, /Hooks, Routing, Redux[\s\S]*Available Days: 5[\s\S]*Hours Per Day: 1.5[\s\S]*Hours: 7.5[\s\S]*Beginner/);
  await post("Regenerate", "/preview", { goalId }, 200);
  assert.equal(await StudyPlan.countDocuments(), 0);

  calls = [];
  const { goalVersion } = preview;
  const saved = await post("Confirm edited draft", "/confirm", { goalId, goalVersion, generatedPlan: "Day 1: Hooks, edited" }, 201);
  assert.equal(saved.source, "ai");
  assert.equal(saved.goalId, goalId);
  assert.equal(saved.generatedPlan, "Day 1: Hooks, edited");
  assert.equal(await StudyPlan.countDocuments(), 1);

  await post("Blank draft", "/confirm", { goalId, goalVersion, generatedPlan: "  " }, 400);
  await post("Draft over the limit", "/confirm", { goalId, goalVersion, generatedPlan: "x".repeat(50_001) }, 400);
  await post("Missing version", "/confirm", { goalId, generatedPlan: "Day 1" }, 400);

  await StudyGoal.findByIdAndUpdate(goalId, { hoursPerDay: 3 });
  await post("Goal edited after preview", "/confirm", { goalId, goalVersion, generatedPlan: "Day 1" }, 409);
  assert.equal(await StudyPlan.countDocuments(), 1);
  assert.equal(calls.length, 0, "confirm never calls the model");
});

test("dates, IDs, model and database failures", async (t) => {
  calls = [];
  const before = await StudyPlan.countDocuments();
  model = () => ({ text: "Day 1" });
  const past = await goalWith(inDays(-1));
  await post("Past deadline", "/preview", { goalId: past.id }, 400);
  await post("Past deadline on confirm", "/confirm", {
    goalId: past.id, goalVersion: past.updatedAt.toISOString(), generatedPlan: "Day 1",
  }, 400);
  await post("31-day plan", "/preview", { goalId: (await goalWith(inDays(30))).id }, 400);
  await post("Invalid ID", "/preview", { goalId: "nope" }, 400);
  await post("Object as ID", "/preview", { goalId: { $ne: null } }, 400);
  await post("Unknown ID", "/preview", { goalId: "0".repeat(24) }, 404);
  assert.equal(calls.length, 0);

  const goalId = (await goalWith(new Date())).id;
  assert.equal((await post("Deadline today", "/preview", { goalId }, 200)).days, 1);
  model = () => ({ text: " " });
  await post("Empty model answer", "/preview", { goalId }, 502);
  model = () => { throw new Error("private provider detail"); };
  assert.doesNotMatch(JSON.stringify(await post("Provider failure", "/preview", { goalId }, 502)), /private/);
  t.mock.method(StudyGoal, "findById", async () => { throw new Error("database down"); });
  await post("Database failure", "/preview", { goalId }, 500);
  assert.equal(await StudyPlan.countDocuments(), before);
});
