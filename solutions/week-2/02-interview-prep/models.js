import mongoose from "mongoose";

const { ObjectId } = mongoose.Schema.Types;
const required = { type: String, required: true };
const profileId = { type: ObjectId, ref: "InterviewProfile", required: true, index: true };

export const InterviewProfile = mongoose.model("InterviewProfile", new mongoose.Schema({
  role: required,
  experienceLevel: { ...required, enum: ["Beginner", "Intermediate", "Advanced"] },
  topics: { type: [String], validate: (topics) => topics.length > 0 },
}, { timestamps: true }));

export const PracticeSet = mongoose.model("PracticeSet", new mongoose.Schema({
  profileId, questionsText: required,
}, { timestamps: true }));

export const AnswerReview = mongoose.model("AnswerReview", new mongoose.Schema({
  profileId, question: required, answer: required, feedback: required,
}, { timestamps: true }));
