import type { Express } from "express";
import mongoose from "mongoose";
import { booleanValue, param } from "../http";
import * as todos from "./Todos/dao";
export default function Lab6(app: Express) {
  app.get("/lab6/status", (_req, res) => res.json({
    mongo: mongoose.connection.readyState === 1,
    configured: Boolean(process.env.DATABASE_CONNECTION_STRING),
    note: process.env.DATABASE_CONNECTION_STRING ? "DATABASE_CONNECTION_STRING configured" : "DATABASE_CONNECTION_STRING not set; using local MongoDB",
  }));
  app.get("/lab6/todos", async (req, res) => res.json(await todos.findTodos(req.query.completed === undefined ? undefined : booleanValue(req.query.completed))));
  app.get("/lab6/todos/:tid", async (req, res) => res.json(await todos.findTodo(param(req, "tid"))));
  app.post("/lab6/todos", async (req, res) => res.status(201).json(await todos.createTodo(req.body)));
  app.put("/lab6/todos/:tid", async (req, res) => res.json(await todos.updateTodo(param(req, "tid"), req.body)));
  app.delete("/lab6/todos/:tid", async (req, res) => { await todos.deleteTodo(param(req, "tid")); res.sendStatus(200); });
}
