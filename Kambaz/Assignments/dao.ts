import { randomUUID } from "node:crypto";
import type { Assignment } from "../Database/types";
import { checkCourse, found, HttpError, numberValue, requireText } from "../../http";

import model from "./model";

export default function AssignmentsDao() {
  const clean = (input: Partial<Assignment>) => {
    const result: Partial<Assignment> = {};
    for (const key of ["description", "due", "available", "until", "notes", "group", "gradeAs", "submissionType", "assignTo"] as const)
      if (typeof input[key] === "string") result[key] = input[key];
    if (input.title !== undefined) result.title = requireText(input.title, "Assignment title");
    if (input.points !== undefined) {
      result.points = numberValue(input.points, "Points");
      if (result.points < 0) throw new HttpError(400, "Points cannot be negative.");
    }
    if (Array.isArray(input.options)) result.options = input.options.filter((v) => typeof v === "string");
    return result;
  };
  return {
    forCourse: async (cid: string) => { await checkCourse(cid); return model.find({ course: cid }).lean(); },
    create: async (cid: string, input: Partial<Assignment>) => {
      await checkCourse(cid);
      const assignment: Assignment = {
        _id: randomUUID(), course: cid, title: requireText(input.title, "Assignment title"),
        description: "", points: 100, due: "", available: "", ...clean(input),
      };
      return (await model.create(assignment)).toObject();
    },
    update: async (id: string, input: Partial<Assignment>) => found(await model.findByIdAndUpdate(id, { $set: clean(input) }, { new: true, runValidators: true }).lean(), "Assignment"),
    remove: async (id: string) => { found(await model.findByIdAndDelete(id), "Assignment"); },
  };
}
