import type { Express } from "express";
import QuizzesDao, { studentView } from "./dao";
import AttemptsDao from "../Attempts/dao";
import { faculty, isFaculty, param, signedIn } from "../../http";

export default function QuizRoutes(app: Express) {
  const dao = QuizzesDao();
  const attempts = AttemptsDao();
  app.get("/api/courses/:cid/quizzes", signedIn, async (req, res) => {
    const user = req.session.currentUser!;
    const quizzes = await dao.forCourse(param(req, "cid"), user);
    const mine = await attempts.summaries(quizzes, user);
    res.json(quizzes.map((quiz) => ({ ...quiz, attempts: mine.get(quiz._id) })));
  });
  app.post("/api/courses/:cid/quizzes", faculty, async (req, res) => res.status(201).json(await dao.create(param(req, "cid"), req.body ?? {})));
  app.get("/api/quizzes/:qid", signedIn, async (req, res) => {
    const user = req.session.currentUser!;
    const quiz = await dao.forUser(param(req, "qid"), user);
    const mine = (await attempts.summaries([quiz], user)).get(quiz._id);
    res.json({ ...(isFaculty(user) ? quiz : studentView(quiz)), attempts: mine });
  });
  app.put("/api/quizzes/:qid", faculty, async (req, res) => res.json(await dao.update(param(req, "qid"), req.body ?? {})));
  app.delete("/api/quizzes/:qid", faculty, async (req, res) => { await dao.remove(param(req, "qid")); res.sendStatus(200); });
}
