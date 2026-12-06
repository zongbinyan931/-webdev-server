import mongoose from "mongoose";
import courses from "./courses.json";
import modules from "./modules.json";
import assignments from "./assignments.json";
import users from "./users.json";
import enrollments from "./enrollments.json";
import Courses from "../Courses/model";
import Modules from "../Modules/model";
import Assignments from "../Assignments/model";
import Users from "../Users/model";
import Enrollments from "../Enrollments/model";
import { hashPassword } from "../Users/passwords";

export async function seedDatabase() {
  const metadata = mongoose.connection.collection<{ _id: string; completedAt: Date }>("seed_metadata");
  if (await metadata.findOne({ _id: "chapter6-v1" })) return;
  await Courses.bulkWrite(courses.map((item) => ({ updateOne: { filter: { _id: item._id }, update: { $setOnInsert: item }, upsert: true } })));
  await Modules.bulkWrite(modules.map((item) => ({ updateOne: { filter: { _id: item._id }, update: { $setOnInsert: item }, upsert: true } })));
  await Assignments.bulkWrite(assignments.map((item) => ({ updateOne: { filter: { _id: item._id }, update: { $setOnInsert: item }, upsert: true } })));
  await Users.bulkWrite(users.map((item) => ({ updateOne: { filter: { _id: item._id }, update: { $setOnInsert: { ...item, dob: "", passwordHash: hashPassword("123") } }, upsert: true } })));
  await Enrollments.bulkWrite(enrollments.map((item) => ({ updateOne: { filter: { user: item.user, course: item.course }, update: { $setOnInsert: item }, upsert: true } })));
  await metadata.updateOne({ _id: "chapter6-v1" }, { $set: { completedAt: new Date() } }, { upsert: true });
}
