import { Schema } from "mongoose";
import type { User } from "../Database/types";

const schema = new Schema<User>({
  _id: { type: String, required: true },
  username: { type: String, required: true, unique: true, trim: true },
  passwordHash: { type: String, required: true },
  firstName: { type: String, default: "" }, lastName: { type: String, default: "" },
  email: { type: String, default: "" }, dob: { type: String, default: "" },
  role: { type: String, enum: ["STUDENT", "TA", "FACULTY", "ADMIN"], default: "STUDENT" },
  loginId: { type: String, default: "" }, section: { type: String, default: "" },
  lastActivity: { type: String, default: "" }, totalActivity: { type: String, default: "" },
}, { collection: "users", versionKey: false });
export default schema;
