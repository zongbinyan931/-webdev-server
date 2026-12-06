import { Schema } from "mongoose";
import type { Assignment } from "../Database/types";

const schema = new Schema<Assignment>({
  _id: { type: String, required: true }, title: { type: String, required: true, trim: true },
  course: { type: String, ref: "CourseModel", required: true, index: true },
  description: { type: String, default: "" }, points: { type: Number, min: 0, default: 100 },
  due: { type: String, default: "" }, available: { type: String, default: "" },
  until: String, notes: String, group: String, gradeAs: String,
  submissionType: String, assignTo: String, options: [String],
}, { collection: "assignments", versionKey: false });
export default schema;
