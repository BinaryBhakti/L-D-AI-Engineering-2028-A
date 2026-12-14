import mongoose from "mongoose";

const { ObjectId } = mongoose.Schema.Types;
const required = { type: String, required: true };

export const Rubric = mongoose.model("Rubric", new mongoose.Schema({
  title: required,
  assignmentInstructions: required,
  criteria: {
    type: [{ _id: false, name: required, description: required }],
    validate: (criteria) => criteria.length > 0,
  },
}, { timestamps: true }));

export const Submission = mongoose.model("Submission", new mongoose.Schema({
  rubricId: { type: ObjectId, ref: "Rubric", required: true },
  projectName: required,
  summary: required,
  codeExcerpt: { type: String, default: "" },
  status: { type: String, enum: ["pending", "reviewed"], default: "pending" },
}, { timestamps: true }));

export const Review = mongoose.model("Review", new mongoose.Schema({
  submissionId: { type: ObjectId, ref: "Submission", required: true, index: true },
  draftFeedback: required,
  finalFeedback: String,
  status: { type: String, enum: ["draft", "approved"], default: "draft" },
}, { timestamps: true }));
