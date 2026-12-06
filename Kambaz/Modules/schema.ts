import { Schema } from "mongoose";
import type { Module } from "../Database/types";

const schema = new Schema<Module>({
  _id: { type: String, required: true }, name: { type: String, required: true, trim: true },
  description: { type: String, default: "" },
  course: { type: String, ref: "CourseModel", required: true, index: true },
  lessons: { type: [{ _id: String, name: String, description: String, module: String }], default: [] },
}, { collection: "modules", versionKey: false });
export default schema;
