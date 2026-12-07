import { Schema } from "mongoose";
import type { Attempt } from "../Database/types";
import { questionSchema } from "../Quizzes/schema";

const schema = new Schema<Attempt>({
  _id: { type: String, required: true },
  quiz: { type: String, ref: "QuizModel", required: true },
  course: { type: String, ref: "CourseModel", required: true, index: true },
  user: { type: String, ref: "UserModel", required: true, index: true },
  number: { type: Number, required: true, min: 1 },
  status: { type: String, enum: ["IN_PROGRESS", "SUBMITTED"], default: "IN_PROGRESS" },
  startedAt: { type: Date, required: true }, deadline: { type: Date, default: null }, submittedAt: { type: Date, default: null },
  questions: { type: [questionSchema], default: [] },
  responses: { type: [{ _id: false, question: String, answer: String, correct: Boolean, points: Number }], default: [] },
  score: { type: Number, default: 0 }, points: { type: Number, default: 0 },
}, { collection: "quiz_attempts", versionKey: false });
schema.index({ quiz: 1, user: 1, number: 1 }, { unique: true });
schema.index({ quiz: 1, user: 1 }, { unique: true, partialFilterExpression: { status: "IN_PROGRESS" }, name: "one_open_attempt" });
export default schema;
