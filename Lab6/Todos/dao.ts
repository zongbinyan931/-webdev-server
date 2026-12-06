import { randomUUID } from "node:crypto";
import model from "./model";
import type { Todo } from "./schema";
import { booleanValue, found, requireText } from "../../http";
export const findTodos = (completed?: boolean) => model.find(completed === undefined ? {} : { completed }).lean();
export const findTodo = async (id: string) => found(await model.findById(id).lean(), "Todo");
export const createTodo = async (input: Partial<Todo>) => (await model.create({
  _id: randomUUID(), title: requireText(input.title, "Title"),
  description: typeof input.description === "string" ? input.description : "",
  completed: input.completed === undefined ? false : booleanValue(input.completed),
})).toObject();
export const updateTodo = async (id: string, input: Partial<Todo>) => {
  const changes: Partial<Todo> = {};
  if (input.title !== undefined) changes.title = requireText(input.title, "Title");
  if (typeof input.description === "string") changes.description = input.description;
  if (input.completed !== undefined) changes.completed = booleanValue(input.completed);
  return found(await model.findByIdAndUpdate(id, { $set: changes }, { new: true, runValidators: true }).lean(), "Todo");
};
export const deleteTodo = async (id: string) => { found(await model.findByIdAndDelete(id), "Todo"); };
