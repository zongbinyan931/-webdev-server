import { Schema } from "mongoose";
import type { Enrollment } from "../Database/types";

const schema = new Schema<Enrollment>({
  _id: { type: String, required: true },
  user: { type: String, ref: "UserModel", required: true, index: true },
  course: { type: String, ref: "CourseModel", required: true, index: true },
}, { collection: "enrollments", versionKey: false });
schema.index({ user: 1, course: 1 }, { unique: true });
export default schema;
