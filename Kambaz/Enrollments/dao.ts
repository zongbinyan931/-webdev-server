import { randomUUID } from "node:crypto";
import model from "./model";
import users from "../Users/model";
import courses from "../Courses/model";
import { checkCourse, found } from "../../http";
import { publicUser } from "../Users/dao";

export default function EnrollmentsDao() {
  return {
    enroll: async (user: string, course: string) => {
      found(await users.exists({ _id: user }), "User");
      await checkCourse(course);
      try {
        return await model.findOneAndUpdate({ user, course }, { $setOnInsert: { _id: randomUUID(), user, course } }, { upsert: true, new: true, runValidators: true }).lean();
      } catch (error) {
        if ((error as { code?: number }).code === 11000) return model.findOne({ user, course }).lean();
        throw error;
      }
    },
    unenroll: (user: string, course: string) => model.deleteMany({ user, course }),
    forUser: (user: string) => model.find({ user }).lean(),
    coursesForUser: async (user: string) => {
      const ids = await model.distinct("course", { user });
      return courses.find({ _id: { $in: ids } }).lean();
    },
    usersForCourse: async (course: string) => {
      await checkCourse(course);
      const ids = await model.distinct("user", { course });
      return (await users.find({ _id: { $in: ids } }).lean()).map(publicUser);
    },
  };
}
