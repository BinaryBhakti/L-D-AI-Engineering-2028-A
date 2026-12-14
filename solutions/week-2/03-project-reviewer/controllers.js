import { z } from "zod";
import { fail, objectId, text } from "../lib/http.js";
import { Review, Rubric, Submission } from "./models.js";
import { draftReview } from "./service.js";

const rubricBody = z.object({
  title: text(200),
  assignmentInstructions: text(5000),
  criteria: z.array(z.object({ name: text(100), description: text(1000) })).min(1).max(20),
});
const submissionBody = z.object({
  rubricId: objectId,
  projectName: text(200),
  summary: text(5000),
  codeExcerpt: z.string().max(20_000).default(""),
});
const approvalBody = z.object({ finalFeedback: text(20_000) });

const find = async (Model, id) => await Model.findById(id) ?? fail(404, `${Model.modelName} not found`);

export async function createRubric(req, res) {
  res.status(201).json(await Rubric.create(rubricBody.parse(req.body)));
}

export async function listRubrics(_req, res) {
  res.json(await Rubric.find().sort({ createdAt: -1 }));
}

export async function createSubmission(req, res) {
  const body = submissionBody.parse(req.body);
  await find(Rubric, body.rubricId);
  res.status(201).json(await Submission.create(body));
}

export async function listSubmissions(_req, res) {
  res.json(await Submission.find().sort({ createdAt: -1 }));
}

export async function createReview(req, res) {
  const submission = await find(Submission, objectId.parse(req.params.id));
  const rubric = await find(Rubric, submission.rubricId);
  const draftFeedback = await draftReview(req.app.locals.model, rubric, submission);
  res.status(201).json(await Review.create({ submissionId: submission.id, draftFeedback }));
}

export async function listReviews(req, res) {
  const { id: submissionId } = await find(Submission, objectId.parse(req.params.id));
  res.json(await Review.find({ submissionId }).sort({ createdAt: -1 }));
}

export async function approveReview(req, res) {
  const id = objectId.parse(req.params.id);
  const { finalFeedback } = approvalBody.parse(req.body);
  const review = await find(Review, id);
  if (review.status === "approved") fail(409, "This review is already approved.");

  // Submission first: if the second write fails, the review is still a draft and approval can be retried.
  await Submission.updateOne({ _id: review.submissionId }, { status: "reviewed" });
  // The status filter lets only one of two simultaneous approvals succeed.
  const approved = await Review.findOneAndUpdate(
    { _id: id, status: "draft" }, { status: "approved", finalFeedback }, { returnDocument: "after" },
  );
  res.json(approved ?? fail(409, "This review is already approved."));
}
