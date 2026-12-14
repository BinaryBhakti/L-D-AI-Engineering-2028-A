import mongoose from "mongoose";
import StudyGoal from "../models/StudyGoal.js";
import StudyPlan from "../models/StudyPlan.js";
import { generateStudyPlan } from "../services/planner.service.js";
import { planDays, planDaysError } from "../services/planDays.js";

const MAX_PLAN_LENGTH = StudyPlan.schema.path("generatedPlan").options.maxlength;
const validId = (id) => typeof id === "string" && mongoose.isObjectIdOrHexString(id);

// Database errors are left to reach the app error handler, which returns 500.
export async function previewPlan(req, res) {
  const { goalId } = req.body ?? {};
  if (!validId(goalId)) return res.status(400).json({ error: "A valid goal ID is required" });

  const goal = await StudyGoal.findById(goalId);
  if (!goal) return res.status(404).json({ error: "Study goal not found" });

  const days = planDays(goal.deadline);
  const dateError = planDaysError(days);
  if (dateError) return res.status(400).json({ error: dateError });

  let generatedPlan;
  try {
    generatedPlan = await generateStudyPlan(goal, days);
  } catch (error) {
    console.error("Plan preview failed:", error.name);
    return res.status(502).json({ error: "AI service failed to generate a plan" });
  }

  res.json({
    goalId,
    days,
    availableHours: days * goal.hoursPerDay,
    goalVersion: goal.updatedAt.toISOString(),
    generatedPlan,
  });
}

export async function confirmPlan(req, res) {
  const { goalId, goalVersion, generatedPlan } = req.body ?? {};
  if (!validId(goalId)) return res.status(400).json({ error: "A valid goal ID is required" });
  if (typeof goalVersion !== "string" || !goalVersion) {
    return res.status(400).json({ error: "The goal version from the preview is required" });
  }
  if (typeof generatedPlan !== "string" || !generatedPlan.trim() || generatedPlan.length > MAX_PLAN_LENGTH) {
    return res.status(400).json({ error: `Plan text must contain 1 to ${MAX_PLAN_LENGTH} characters` });
  }

  const goal = await StudyGoal.findById(goalId);
  if (!goal) return res.status(404).json({ error: "Study goal not found" });
  if (goal.updatedAt.toISOString() !== goalVersion) {
    return res.status(409).json({ error: "The goal changed after this preview. Generate a new preview." });
  }
  const dateError = planDaysError(planDays(goal.deadline));
  if (dateError) return res.status(400).json({ error: dateError });

  res.status(201).json(await StudyPlan.create({
    goalId,
    title: `AI Study Plan: ${goal.subject}`.slice(0, 120),
    generatedPlan,
    source: "ai",
  }));
}
