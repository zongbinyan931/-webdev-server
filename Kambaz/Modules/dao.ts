import { randomUUID } from "node:crypto";
import type { Module } from "../Database/types";
import { checkCourse, found, requireText } from "../../http";

import model from "./model";

export default function ModulesDao() {
  return {
    forCourse: async (cid: string) => { await checkCourse(cid); return model.find({ course: cid }).lean(); },
    create: async (cid: string, input: Partial<Module>) => {
      await checkCourse(cid);
      const module: Module = {
        _id: randomUUID(), course: cid, name: requireText(input.name, "Module name"),
        description: typeof input.description === "string" ? input.description : "", lessons: [],
      };
      return (await model.create(module)).toObject();
    },
    update: async (id: string, input: Partial<Module>) => {
      const updates: Partial<Module> = {};
      if (input.name !== undefined) updates.name = requireText(input.name, "Module name");
      if (typeof input.description === "string") updates.description = input.description;
      return found(await model.findByIdAndUpdate(id, { $set: updates }, { new: true, runValidators: true }).lean(), "Module");
    },
    remove: async (id: string) => { found(await model.findByIdAndDelete(id), "Module"); },
  };
}
