import { Schema } from "mongoose";
import type { Course } from "../Database/types";

const schema = new Schema<Course>({
  _id: { type: String, required: true }, name: { type: String, required: true, trim: true },
  number: { type: String, default: "" }, description: { type: String, default: "" },
  startDate: { type: String, default: "" }, endDate: { type: String, default: "" },
  department: { type: String, default: "" }, credits: { type: Number, default: 3 },
  image: { type: String, default: "/images/reactjs.jpg" }, term: { type: String, default: "Fall 2026" },
}, { collection: "courses", versionKey: false });
export default schema;
