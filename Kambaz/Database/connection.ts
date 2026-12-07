import mongoose from "mongoose";
import courses from "../Courses/model";
import modules from "../Modules/model";
import assignments from "../Assignments/model";
import users from "../Users/model";
import enrollments from "../Enrollments/model";
import todos from "../../Lab6/Todos/model";
import quizzes from "../Quizzes/model";
import attempts from "../Attempts/model";

export async function connectDatabase(uri = process.env.DATABASE_CONNECTION_STRING, dbName?: string) {
  if (!uri && process.env.SERVER_ENV === "production") throw new Error("DATABASE_CONNECTION_STRING is required in production.");
  mongoose.set("bufferCommands", false);
  await mongoose.connect(uri || "mongodb://127.0.0.1:27017/kambaz", { serverSelectionTimeoutMS: 10000, autoCreate: false, autoIndex: false, ...(dbName ? { dbName } : {}) });
  for (const model of [courses, modules, assignments, users, enrollments, todos, quizzes, attempts]) {
    await model.createCollection();
    await model.createIndexes();
  }
}
