import type { Express } from "express";
import EnrollmentsDao from "./dao";
import { checkUserAccess, param, signedIn, userId } from "../../http";

export default function EnrollmentRoutes(app: Express) {
  const dao = EnrollmentsDao();
  app.get("/api/users/:uid/enrollments", signedIn, async (req, res) => {
    const id = userId(req); checkUserAccess(req, id); res.json(await dao.forUser(id));
  });
  app.get("/api/courses/:cid/users", async (req, res) => {
    res.json(await dao.usersForCourse(param(req, "cid")));
  });
  app.post("/api/users/:uid/courses/:cid", signedIn, async (req, res) => {
    const uid = userId(req); checkUserAccess(req, uid);
    res.json(await dao.enroll(uid, param(req, "cid")));
  });
  app.delete("/api/users/:uid/courses/:cid", signedIn, async (req, res) => {
    const uid = userId(req); checkUserAccess(req, uid);
    await dao.unenroll(uid, param(req, "cid")); res.sendStatus(200);
  });
}
