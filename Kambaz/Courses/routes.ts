import type { Express, RequestHandler } from "express";
import CoursesDao from "./dao";
import EnrollmentsDao from "../Enrollments/dao";
import { faculty, param, signedIn, userId, checkUserAccess } from "../../http";

export default function CourseRoutes(app: Express) {
  const dao = CoursesDao();
  const enrollments = EnrollmentsDao();
  app.get("/api/courses", async (_req, res) => res.json(await dao.findAll()));
  app.get("/api/courses/:cid", async (req, res) => res.json(await dao.findById(param(req, "cid"))));
  app.get("/api/users/:uid/courses", signedIn, async (req, res) => {
    const id = userId(req);
    checkUserAccess(req, id);
    res.json(await enrollments.coursesForUser(id));
  });
  const create: RequestHandler = async (req, res) => {
    const course = await dao.create(req.body);
    await enrollments.enroll(req.session.currentUser!._id, course._id);
    res.status(201).json(course);
  };
  app.post("/api/users/current/courses", faculty, create);
  app.post("/api/courses", faculty, create);
  app.put("/api/courses/:cid", faculty, async (req, res) => res.json(await dao.update(param(req, "cid"), req.body)));
  app.delete("/api/courses/:cid", faculty, async (req, res) => { await dao.remove(param(req, "cid")); res.sendStatus(200); });
}
