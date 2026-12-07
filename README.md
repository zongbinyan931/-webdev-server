# Webdev Server

Zongbin Yan · CS 5610-02

The `project` branch is the API for the Kambaz Quizzes final project. It stores Kambaz users, courses, modules, assignments, enrollments, quizzes, quiz attempts, Lab 6 todos, and sessions in MongoDB through Mongoose. Chapter 6 (A6) remains on the `ch6` branch.

- API: https://zongbin-webdev-server-project.onrender.com (health check `/lab6/status`)
- Client: https://webdev-client-git-project-zongbin-yans-projects.vercel.app
- Client repository: https://github.com/zongbinyan931/webdev-client/tree/project

## Run

```sh
npm ci
cp .env.example .env
npm run seed
npm start
```

Start a local MongoDB instance on port 27017, or set `DATABASE_CONNECTION_STRING` in `.env` to an Atlas URI with a dedicated database (the project service uses `kambaz_project`). Keep the URI and `SESSION_SECRET` out of source control. The HTTP server listens on port 4000.

`SEED_DATABASE=true` initializes the supplied course data once. Later starts keep edits and deletions. `npm run seed` uses the same non-destructive initialization marker. The sample accounts are `iron_man` (student), `nick_fury` (faculty), and `nick_fury_admin` (administrator); their sample password is `123`. The administrator username is distinct because usernames are unique.

## Endpoints

- `/lab6/status`: connection status without credentials.
- `/lab6/todos`: persistent todo CRUD, including `?completed=true` and `?completed=false`.
- `/api/users`: user list, `?role=FACULTY`, `?name=bru`, and individual documents at `/:uid`.
- `/api/users/signup`, `/signin`, `/profile`, `/signout`: account and session operations.
- `/api/courses`: course CRUD.
- `/api/courses/:cid/modules` and `/api/modules/:mid`: course-scoped module CRUD.
- `/api/courses/:cid/assignments` and `/api/assignments/:aid`: assignment CRUD.
- `/api/users/:uid/courses/:cid`: enroll and unenroll; `current` resolves to the signed-in user.
- `/api/courses/:cid/users`: enrolled people only.
- `/api/courses/:cid/quizzes` and `/api/quizzes/:qid`: quiz CRUD with embedded multiple-choice, true/false, and fill-in-the-blank questions. Faculty see everything; students see only published quizzes of their own courses, without answer keys or access codes.
- `POST /api/quizzes/:qid/attempts` starts or resumes an attempt; `PUT /api/attempts/:atid` saves answers; `POST /api/attempts/:atid/submit` grades on the server; `GET /api/quizzes/:qid/attempts/latest` returns the student's last submitted attempt. `POST /api/quizzes/:qid/preview` grades a faculty preview without storing it. Availability dates, attempt limits, access codes, and time limits are enforced on the server.

Public reads support the lab exercises. Content writes require a faculty or administrator session. Administrators can edit user roles. Password hashes are not returned. The Lab 5 endpoints remain available for the earlier exercises.

## Checks

```sh
npm run build
npm test
```

Tests start a disposable MongoDB process by default. If MongoDB is already available, set `TEST_DATABASE_URI` instead. Tests create and remove a uniquely named `kambaz_test_…` database; they never reset the application's database. The GitHub Actions workflow runs the same suite against a MongoDB service, including database reconnection, session persistence, duplicate signup, enrollment, cascading course deletion, quiz validation, server-side grading, attempt and time limits, and the unsaved faculty preview.

## Render

The `zongbin-webdev-server-project` free web service deploys the `project` branch and uses its own `kambaz_project` database, so the A5 and A6 services and data are unaffected. Build: `npm ci --omit=dev`. Start: `npm start`. Health check: `/lab6/status`.

Set `DATABASE_CONNECTION_STRING`, `SESSION_SECRET`, `SERVER_ENV=production`, `SEED_DATABASE=true`, `CLIENT_URL` to the exact project Vercel preview origin, and `SERVER_URL` to the Render hostname. The included `render.yaml` documents these settings. Multiple client origins may be comma-separated. The client's `NEXT_PUBLIC_HTTP_SERVER` points to this service in the Vercel Preview environment scoped to `project`.
