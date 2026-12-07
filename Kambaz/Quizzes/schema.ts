import { Schema } from "mongoose";
import type { Question, Quiz } from "../Database/types";

export const QUIZ_TYPES = ["GRADED_QUIZ", "PRACTICE_QUIZ", "GRADED_SURVEY", "UNGRADED_SURVEY"];
export const ASSIGNMENT_GROUPS = ["QUIZZES", "EXAMS", "ASSIGNMENTS", "PROJECT"];
export const SHOW_CORRECT_ANSWERS = ["IMMEDIATELY", "AFTER_DUE_DATE", "NEVER"];
export const QUESTION_TYPES = ["MULTIPLE_CHOICE", "TRUE_FALSE", "FILL_IN_BLANK"];

export const questionSchema = new Schema<Question>({
  _id: { type: String, required: true },
  type: { type: String, enum: QUESTION_TYPES, default: "MULTIPLE_CHOICE" },
  title: { type: String, default: "" }, points: { type: Number, min: 0, default: 0 },
  question: { type: String, default: "" },
  choices: { type: [{ _id: { type: String, required: true }, text: { type: String, default: "" }, correct: { type: Boolean, default: false } }], default: [] },
  answers: { type: [String], default: [] },
});
const schema = new Schema<Quiz>({
  _id: { type: String, required: true },
  course: { type: String, ref: "CourseModel", required: true, index: true },
  title: { type: String, required: true, trim: true }, description: { type: String, default: "" },
  quizType: { type: String, enum: QUIZ_TYPES, default: "GRADED_QUIZ" },
  assignmentGroup: { type: String, enum: ASSIGNMENT_GROUPS, default: "QUIZZES" },
  points: { type: Number, min: 0, default: 0 },
  shuffleAnswers: { type: Boolean, default: true },
  timeLimit: { type: Number, min: 0, default: 20 },
  multipleAttempts: { type: Boolean, default: false },
  howManyAttempts: { type: Number, min: 1, default: 1 },
  showCorrectAnswers: { type: String, enum: SHOW_CORRECT_ANSWERS, default: "IMMEDIATELY" },
  accessCode: { type: String, default: "" },
  oneQuestionAtATime: { type: Boolean, default: true },
  webcamRequired: { type: Boolean, default: false },
  lockQuestionsAfterAnswering: { type: Boolean, default: false },
  dueDate: { type: String, default: "" }, availableDate: { type: String, default: "" }, untilDate: { type: String, default: "" },
  published: { type: Boolean, default: false },
  questions: { type: [questionSchema], default: [] },
}, { collection: "quizzes", versionKey: false });
export default schema;
