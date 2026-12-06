import type { Express, Request, Response } from "express";
import type { PublicUser } from "../Database/types";
import UsersDao, { publicUser } from "./dao";
import { checkUserAccess, faculty, param, requireText, signedIn } from "../../http";

async function beginSession(req: Request, res: Response, user: PublicUser, status = 200) {
  await new Promise<void>((resolve, reject) => req.session.regenerate((error) => error ? reject(error) : resolve()));
  req.session.currentUser = user;
  await new Promise<void>((resolve, reject) => req.session.save((error) => error ? reject(error) : resolve()));
  res.status(status).json(user);
}
export default function UserRoutes(app: Express) {
  const dao = UsersDao();
  app.post("/api/users/signin", async (req, res) => {
    const user = await dao.authenticate(requireText(req.body.username, "Username"), requireText(req.body.password, "Password"));
    await beginSession(req, res, user);
  });
  app.post("/api/users/signup", async (req, res) => {
    const user = await dao.create(req.body);
    await beginSession(req, res, user, 201);
  });
  app.get("/api/users/profile", signedIn, async (req, res) => {
    const user = publicUser(await dao.findById(req.session.currentUser!._id));
    req.session.currentUser = user;
    res.json(user);
  });
  app.post("/api/users/signout", async (req, res) => {
    await new Promise<void>((resolve, reject) => req.session.destroy((error) => error ? reject(error) : resolve()));
    res.clearCookie("connect.sid", { path: "/" });
    res.sendStatus(200);
  });
  app.get("/api/users", async (req, res) => res.json(await dao.findAll(
    typeof req.query.role === "string" ? req.query.role : undefined,
    typeof req.query.name === "string" ? req.query.name : undefined,
  )));
  app.get("/api/users/:uid", async (req, res) => res.json(publicUser(await dao.findById(param(req, "uid")))));
  app.post("/api/users", faculty, async (req, res) => res.status(201).json(await dao.create(req.body, req.session.currentUser?.role === "ADMIN")));
  app.put("/api/users/:uid", signedIn, async (req, res) => {
    const id = param(req, "uid");
    checkUserAccess(req, id);
    const user = await dao.update(id, req.body, req.session.currentUser?.role === "ADMIN");
    if (req.session.currentUser?._id === id) req.session.currentUser = user;
    res.json(user);
  });
  app.delete("/api/users/:uid", faculty, async (req, res) => {
    const id = param(req, "uid");
    await dao.remove(id);
    if (req.session.currentUser?._id === id) delete req.session.currentUser;
    res.sendStatus(200);
  });
}
