import { randomUUID } from "node:crypto";
import type { Course } from "../Database/types";
import { found, numberValue, requireText } from "../../http";

import model from "./model";
import modules from "../Modules/model";
import assignments from "../Assignments/model";
import enrollments from "../Enrollments/model";
import quizzes from "../Quizzes/model";
import attempts from "../Attempts/model";

export default function CoursesDao() {
  const clean = (input: Partial<Course>) => {
    const result: Partial<Course> = {};
    for (const key of ["name", "number", "description", "startDate", "endDate", "department", "image", "term"] as const)
      if (typeof input[key] === "string") result[key] = input[key];
    if (input.name !== undefined) result.name = requireText(input.name, "Course name");
    if (input.credits !== undefined) result.credits = numberValue(input.credits, "Credits");
    return result;
  };
  return {
    findAll: () => model.find().lean(),
    findById: async (id: string) => found(await model.findById(id).lean(), "Course"),
    create: async (input: Partial<Course>) => {
      const course: Course = {
        _id: randomUUID(), name: requireText(input.name, "Course name"), number: "", description: "",
        startDate: "", endDate: "", department: "", credits: 3, image: "/images/reactjs.jpg", term: "Fall 2026",
        ...clean(input),
      };
      return (await model.create(course)).toObject();
    },
    update: async (id: string, input: Partial<Course>) => found(await model.findByIdAndUpdate(id, { $set: clean(input) }, { new: true, runValidators: true }).lean(), "Course"),
    remove: async (id: string) => {
      found(await model.findByIdAndDelete(id), "Course");
      await Promise.all([modules.deleteMany({ course: id }), assignments.deleteMany({ course: id }), enrollments.deleteMany({ course: id }),
        quizzes.deleteMany({ course: id }), attempts.deleteMany({ course: id })]);
    },
  };
}
