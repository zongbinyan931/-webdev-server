# Webdev Server

Zongbin Yan — CS5610, Chapter 6

The `ch6` branch stores Kambaz users, courses, modules, assignments, enrollments, Lab 6 todos, and sessions in MongoDB through Mongoose.

## Run

```sh
npm ci
cp .env.example .env
npm run seed
npm start
```

Start a local MongoDB instance on port 27017, or set `DATABASE_CONNECTION_STRING` in `.env` to an Atlas URI with a dedicated `kambaz` database. Keep the URI and `SESSION_SECRET` out of source control. The HTTP server listens on port 4000.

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

Course, module, assignment, enrollment, and user routes follow the Chapter 6 REST APIs and do not require a session; `current` paths do. Only administrators can assign roles or change administrator accounts, and only the account owner or an administrator can change a password. Password hashes are not returned. The Lab 5 endpoints remain available for the earlier exercises.

## Checks

```sh
npm run build
npm test
```

Tests start a disposable MongoDB process by default. If MongoDB is already available, set `TEST_DATABASE_URI` instead. Tests create and remove a uniquely named `kambaz_test_…` database; they never reset the application's `kambaz` database. The GitHub Actions workflow runs the same suite against a MongoDB service, including database reconnection, session persistence, duplicate signup, enrollment, and cascading course deletion.

## Render

Create a separate **free** web service from `ch6`; keep the A5 service as it is. Build: `npm ci --omit=dev`. Start: `npm start`. Health check: `/lab6/status`.

Set `DATABASE_CONNECTION_STRING`, `SESSION_SECRET`, `SERVER_ENV=production`, `SEED_DATABASE=true`, `CLIENT_URL` to the exact ch6 Vercel preview origin, and `SERVER_URL` to this new Render hostname. The included `render.yaml` documents these settings. Multiple client origins may be comma-separated.

Set the client's `NEXT_PUBLIC_HTTP_SERVER` to the new HTTPS origin in the Vercel Preview environment scoped to `ch6`, then redeploy. Validate `/lab6/status`, sign in, and exercise the database-backed screens before submitting the ch6 client URL at https://kambaz.dev/assignments/a6.
