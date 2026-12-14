import { z } from "zod";
import { fail, objectId, text } from "../lib/http.js";
import { AnswerReview, InterviewProfile, PracticeSet } from "./models.js";
import { evaluateAnswer, generateQuestions } from "./service.js";

const profileBody = z.object({
  role: text(100),
  experienceLevel: z.enum(["Beginner", "Intermediate", "Advanced"]),
  topics: z.array(text(100)).min(1).max(20),
});
const practiceBody = z.object({ profileId: objectId, questionCount: z.int().min(1).max(10) });
const reviewBody = z.object({ profileId: objectId, question: text(2000), answer: text(10_000) });

const findProfile = async (id) => await InterviewProfile.findById(id) ?? fail(404, "Profile not found");

export async function createProfile(req, res) {
  res.status(201).json(await InterviewProfile.create(profileBody.parse(req.body)));
}

export async function listProfiles(_req, res) {
  res.json(await InterviewProfile.find().sort({ createdAt: -1 }));
}

export async function generatePractice(req, res) {
  const { profileId, questionCount } = practiceBody.parse(req.body);
  const profile = await findProfile(profileId);
  const questionsText = await generateQuestions(req.app.locals.model, profile, questionCount);
  res.status(201).json(await PracticeSet.create({ profileId, questionsText }));
}

export async function reviewAnswer(req, res) {
  const { profileId, question, answer } = reviewBody.parse(req.body);
  const profile = await findProfile(profileId);
  const feedback = await evaluateAnswer(req.app.locals.model, profile, question, answer);
  res.status(201).json(await AnswerReview.create({ profileId, question, answer, feedback }));
}

export async function listReviews(req, res) {
  const { id: profileId } = await findProfile(objectId.parse(req.params.id));
  res.json(await AnswerReview.find({ profileId }).sort({ createdAt: -1 }));
}
