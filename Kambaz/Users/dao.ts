import { randomUUID } from "node:crypto";
import type { PublicUser, User } from "../Database/types";
import model from "./model";
import enrollments from "../Enrollments/model";
import { hashPassword, matchesPassword } from "./passwords";
import { found, HttpError, requireText } from "../../http";

export function publicUser(user: User): PublicUser {
  const { passwordHash: _passwordHash, ...safe } = user;
  return safe;
}
export default function UsersDao() {
  async function checkUsername(username: string, id?: string) {
    if (await model.exists({ username, ...(id ? { _id: { $ne: id } } : {}) }))
      throw new HttpError(409, "Username already exists.");
  }
  function fields(input: Record<string, unknown>) {
    const result: Record<string, string> = {};
    for (const key of ["firstName", "lastName", "email", "dob", "loginId", "section", "lastActivity", "totalActivity"])
      if (typeof input[key] === "string") result[key] = input[key];
    return result;
  }
  return {
    findAll: async (role?: string, name?: string) => {
      const escaped = name?.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const users = await model.find({
        ...(role ? { role } : {}),
        ...(escaped ? { $or: [{ firstName: { $regex: escaped, $options: "i" } }, { lastName: { $regex: escaped, $options: "i" } }] } : {}),
      }).lean();
      return users.map(publicUser);
    },
    findById: async (id: string) => found(await model.findById(id).lean(), "User"),
    authenticate: async (username: string, password: string) => {
      const user = await model.findOne({ username }).lean();
      if (!user || !matchesPassword(password, user.passwordHash)) throw new HttpError(401, "Invalid username or password.");
      return publicUser(user);
    },
    create: async (input: Record<string, unknown>, allowRole = false) => {
      const username = requireText(input.username, "Username");
      const password = requireText(input.password, "Password");
      await checkUsername(username);
      const role = allowRole && ["STUDENT", "TA", "FACULTY", "ADMIN"].includes(String(input.role))
        ? String(input.role) : input.role === "FACULTY" ? "FACULTY" : "STUDENT";
      const user: User = {
        _id: randomUUID(), username, passwordHash: hashPassword(password), role,
        firstName: "", lastName: "", email: "", dob: "", loginId: "", section: "",
        lastActivity: "", totalActivity: "", ...fields(input),
      };
      return publicUser((await model.create(user)).toObject());
    },
    update: async (id: string, input: Record<string, unknown>, allowRole = false, allowPassword = false) => {
      const user = found(await model.findById(id).lean(), "User");
      const username = input.username === undefined ? user.username : requireText(input.username, "Username");
      await checkUsername(username, id);
      const updates: Partial<User> = { ...fields(input), username };
      if (typeof input.password === "string" && input.password && !matchesPassword(input.password, user.passwordHash)) {
        if (!allowPassword) throw new HttpError(403, "Only the account owner or an administrator can change a password.");
        updates.passwordHash = hashPassword(input.password);
      }
      if (allowRole && input.role !== undefined) {
        if (!["STUDENT", "TA", "FACULTY", "ADMIN"].includes(String(input.role))) throw new HttpError(400, "Invalid role.");
        updates.role = String(input.role);
      }
      return publicUser(found(await model.findByIdAndUpdate(id, { $set: updates }, { new: true, runValidators: true }).lean(), "User"));
    },
    remove: async (id: string) => {
      found(await model.findByIdAndDelete(id), "User");
      await enrollments.deleteMany({ user: id });
    },
  };
}
