import type { Express } from "express";
import AttemptsDao from "./dao";
import QuizzesDao from "../Quizzes/dao";
import { faculty, param, signedIn } from "../../http";

export default function AttemptRoutes(app: Express) {
  const dao = AttemptsDao();
  const quizzes = QuizzesDao();
  app.post("/api/quizzes/:qid/attempts", signedIn, async (req, res) => {
    const user = req.session.currentUser!;
    res.json(await dao.start(await quizzes.forUser(param(req, "qid"), user), user, req.body?.accessCode));
  });
  app.post("/api/quizzes/:qid/preview", faculty, async (req, res) => {
    res.json(dao.preview(await quizzes.forUser(param(req, "qid"), req.session.currentUser!), req.body?.answers));
  });
  app.get("/api/quizzes/:qid/attempts/latest", signedIn, async (req, res) => {
    const user = req.session.currentUser!;
    res.json(await dao.latest(await quizzes.forUser(param(req, "qid"), user), user));
  });
  app.put("/api/attempts/:atid", signedIn, async (req, res) => res.json(await dao.save(param(req, "atid"), req.session.currentUser!, req.body?.answers)));
  app.post("/api/attempts/:atid/submit", signedIn, async (req, res) => res.json(await dao.submit(param(req, "atid"), req.session.currentUser!, req.body?.answers)));
}
