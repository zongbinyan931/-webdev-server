import type { Express } from "express";
import AssignmentsDao from "./dao";
import { faculty, param } from "../../http";

export default function AssignmentRoutes(app: Express) {
  const dao = AssignmentsDao();
  app.get("/api/courses/:cid/assignments", async (req, res) => res.json(await dao.forCourse(param(req, "cid"))));
  app.post("/api/courses/:cid/assignments", faculty, async (req, res) => res.status(201).json(await dao.create(param(req, "cid"), req.body)));
  app.put("/api/assignments/:aid", faculty, async (req, res) => res.json(await dao.update(param(req, "aid"), req.body)));
  app.delete("/api/assignments/:aid", faculty, async (req, res) => { await dao.remove(param(req, "aid")); res.sendStatus(200); });
}
