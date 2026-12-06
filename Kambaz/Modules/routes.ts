import type { Express } from "express";
import ModulesDao from "./dao";
import { faculty, param } from "../../http";

export default function ModuleRoutes(app: Express) {
  const dao = ModulesDao();
  app.get("/api/courses/:cid/modules", async (req, res) => res.json(await dao.forCourse(param(req, "cid"))));
  app.post("/api/courses/:cid/modules", faculty, async (req, res) => res.status(201).json(await dao.create(param(req, "cid"), req.body)));
  app.put("/api/modules/:mid", faculty, async (req, res) => res.json(await dao.update(param(req, "mid"), req.body)));
  app.delete("/api/modules/:mid", faculty, async (req, res) => { await dao.remove(param(req, "mid")); res.sendStatus(200); });
}
