import { Schema } from "mongoose";
export interface Todo { _id: string; title: string; description: string; completed: boolean }
export default new Schema<Todo>({
  _id: { type: String, required: true },
  title: { type: String, required: true, trim: true },
  description: { type: String, default: "" },
  completed: { type: Boolean, default: false },
}, { collection: "todos", versionKey: false });
