import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { createApp } from "../app";
import { connectDatabase } from "../Kambaz/Database/connection";
import { seedDatabase } from "../Kambaz/Database/seed";

let mongo: MongoMemoryServer | undefined;
const testDatabase = `kambaz_test_${randomUUID().replaceAll("-", "")}`;
let server: Server;
let base: string;
before(async () => {
  process.env.SERVER_ENV = "development";
  process.env.SESSION_SECRET = "integration-tests-session-secret";
  if (!process.env.TEST_DATABASE_URI) mongo = await MongoMemoryServer.create();
  process.env.DATABASE_CONNECTION_STRING = process.env.TEST_DATABASE_URI || mongo!.getUri();
  await connectDatabase(process.env.DATABASE_CONNECTION_STRING, testDatabase);
  await seedDatabase();
  server = createApp().listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  [faculty, student, otherStudent, otherFaculty] = await Promise.all([login("nick_fury"), login("iron_man"), login("dark_knight"), login("bruce_banner")]);
});
after(async () => {
  if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
  if (mongoose.connection.name === testDatabase) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});
async function request(path: string, method = "GET", body?: unknown, cookie = "") {
  const response = await fetch(base + path, {
    method, headers: { ...(body === undefined ? {} : { "Content-Type": "application/json" }), ...(cookie ? { Cookie: cookie } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  const data = response.headers.get("content-type")?.includes("json") ? JSON.parse(text) : text;
  return { status: response.status, data };
}
async function login(username: string) {
  const response = await fetch(base + "/api/users/signin", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username, password: "123" }),
  });
  assert.equal(response.status, 200);
  return response.headers.get("set-cookie")!.split(";")[0];
}
const questions = () => [
  { _id: "q1", type: "MULTIPLE_CHOICE", title: "Planets", points: 4, question: "<p>Largest planet?</p><script>alert(1)</script>",
    choices: [{ _id: "a", text: "Mars", correct: false }, { _id: "b", text: "Jupiter", correct: true }, { _id: "c", text: "Venus", correct: false }] },
  { _id: "q2", type: "TRUE_FALSE", title: "Sun", points: 3, question: "<p>The sun is a star.</p>",
    choices: [{ _id: "true", text: "True", correct: true }, { _id: "false", text: "False", correct: false }] },
  { _id: "q3", type: "FILL_IN_BLANK", title: "Moon", points: 3, question: "<p>Earth's satellite is the ___.</p>", answers: ["Moon", "the moon"] },
];
let faculty = "", student = "", otherStudent = "", otherFaculty = "";
async function createQuiz(fields: Record<string, unknown> = {}) {
  const created = await request("/api/courses/RS101/quizzes", "POST", { title: "Space quiz", questions: questions(), published: true, ...fields }, faculty);
  assert.equal(created.status, 201, JSON.stringify(created.data));
  return created.data;
}


test("faculty quiz CRUD applies defaults, validates questions and dates, and sanitizes HTML", async () => {
  const created = await request("/api/courses/RS101/quizzes", "POST", {}, faculty);
  assert.equal(created.status, 201);
  const quiz = created.data;
  assert.equal(quiz.title, "Unnamed Quiz"); assert.equal(quiz.quizType, "GRADED_QUIZ"); assert.equal(quiz.assignmentGroup, "QUIZZES");
  assert.equal(quiz.shuffleAnswers, true); assert.equal(quiz.timeLimit, 20); assert.equal(quiz.multipleAttempts, false);
  assert.equal(quiz.howManyAttempts, 1); assert.equal(quiz.oneQuestionAtATime, true); assert.equal(quiz.webcamRequired, false);
  assert.equal(quiz.lockQuestionsAfterAnswering, false); assert.equal(quiz.published, false); assert.equal(quiz.accessCode, "");
  const updated = await request(`/api/quizzes/${quiz._id}`, "PUT", {
    title: "Saved quiz", description: '<p>Read <a href="javascript:alert(1)">this</a></p><img src=x onerror=alert(1)>',
    questions: questions(), dueDate: "2030-01-10T04:59:00.000Z", availableDate: "2030-01-01T05:00:00.000Z", untilDate: "2030-01-11T04:59:00.000Z",
    quizType: "PRACTICE_QUIZ", multipleAttempts: true, howManyAttempts: 3, course: "RS102", _id: "hijack",
  }, faculty);
  assert.equal(updated.status, 200, JSON.stringify(updated.data));
  assert.equal(updated.data._id, quiz._id); assert.equal(updated.data.course, "RS101");
  assert.equal(updated.data.points, 10); assert.equal(updated.data.questions.length, 3);
  assert.ok(!updated.data.description.includes("javascript:") && !updated.data.description.includes("onerror"));
  assert.ok(!updated.data.questions[0].question.includes("<script>"));
  assert.deepEqual(updated.data.questions[2].answers, ["Moon", "the moon"]);
  const read = await request(`/api/quizzes/${quiz._id}`, "GET", undefined, faculty);
  assert.equal(read.data.title, "Saved quiz"); assert.equal(read.data.questions[0].choices[1].correct, true);
  for (const body of [
    { questions: [{ type: "MULTIPLE_CHOICE", choices: [{ text: "A" }, { text: "B" }] }] },
    { questions: [{ type: "MULTIPLE_CHOICE", choices: [{ text: "A", correct: true }] }] },
    { questions: [{ type: "FILL_IN_BLANK", answers: ["  "] }] },
    { questions: [{ type: "ESSAY" }] },
    { availableDate: "2030-02-01T00:00:00.000Z" },
    { timeLimit: -5 }, { howManyAttempts: 0 }, { title: "" }, { shuffleAnswers: "yes" }, { dueDate: "not a date" },
  ]) assert.equal((await request(`/api/quizzes/${quiz._id}`, "PUT", body, faculty)).status, 400, JSON.stringify(body));
  const list = (await request("/api/courses/RS101/quizzes", "GET", undefined, faculty)).data;
  const summary = list.find((q: { _id: string }) => q._id === quiz._id);
  assert.equal(summary.questionCount, 3); assert.ok(!("questions" in summary));
  assert.equal((await request(`/api/quizzes/${quiz._id}`, "DELETE", undefined, faculty)).status, 200);
  assert.equal((await request(`/api/quizzes/${quiz._id}`, "GET", undefined, faculty)).status, 404);
});

test("students see only published quizzes of their courses, without answers or access codes", async () => {
  const quiz = await createQuiz({ published: false, accessCode: "secret" });
  assert.equal((await request("/api/courses/RS101/quizzes")).status, 401);
  assert.equal((await request("/api/courses/RS101/quizzes", "POST", { title: "Nope" }, student)).status, 403);
  assert.equal((await request(`/api/quizzes/${quiz._id}`, "PUT", { published: true }, student)).status, 403);
  assert.ok(!(await request("/api/courses/RS101/quizzes", "GET", undefined, student)).data.some((q: { _id: string }) => q._id === quiz._id));
  assert.equal((await request(`/api/quizzes/${quiz._id}`, "GET", undefined, student)).status, 404);
  assert.equal((await request(`/api/quizzes/${quiz._id}`, "PUT", { published: true }, faculty)).data.published, true);
  const listed = (await request("/api/courses/RS101/quizzes", "GET", undefined, student)).data.find((q: { _id: string }) => q._id === quiz._id);
  assert.equal(listed.questionCount, 3); assert.equal(listed.requiresAccessCode, true);
  assert.ok(!("questions" in listed) && !("accessCode" in listed));
  assert.deepEqual(listed.attempts, { used: 0, allowed: 1, inProgress: false, lastScore: null, lastPoints: null, lastSubmittedAt: null });
  const details = (await request(`/api/quizzes/${quiz._id}`, "GET", undefined, student)).data;
  assert.ok(!("questions" in details) && !("accessCode" in details));
  assert.equal((await request("/api/courses/RS103/quizzes", "GET", undefined, student)).status, 403);
  await request(`/api/quizzes/${quiz._id}`, "DELETE", undefined, faculty);
});

test("a student attempt is graded on the server and the result persists", async () => {
  const quiz = await createQuiz({ accessCode: "orbit" });
  assert.equal((await request(`/api/quizzes/${quiz._id}/attempts`, "POST", { accessCode: "wrong" }, student)).status, 403);
  const started = await request(`/api/quizzes/${quiz._id}/attempts`, "POST", { accessCode: " orbit " }, student);
  assert.equal(started.status, 200, JSON.stringify(started.data));
  const attempt = started.data;
  assert.equal(attempt.number, 1); assert.equal(attempt.status, "IN_PROGRESS");
  assert.ok(attempt.deadline && Date.parse(attempt.deadline) - Date.parse(attempt.startedAt) === 20 * 60_000);
  const serialized = JSON.stringify(attempt.questions);
  assert.ok(!serialized.includes('"correct"') && !serialized.includes("the moon"));
  assert.deepEqual(attempt.questions.find((q: { _id: string }) => q._id === "q2").choices.map((c: { _id: string }) => c._id), ["true", "false"]);
  const resumed = await request(`/api/quizzes/${quiz._id}/attempts`, "POST", {}, student);
  assert.equal(resumed.data._id, attempt._id);
  assert.equal((await request(`/api/attempts/${attempt._id}`, "PUT", { answers: { q1: "b", q2: "false" } }, student)).status, 200);
  assert.equal((await request(`/api/attempts/${attempt._id}`, "PUT", { answers: { q1: "a" } }, otherStudent)).status, 404);
  assert.deepEqual((await request(`/api/quizzes/${quiz._id}/attempts`, "POST", {}, student)).data.answers, { q1: "b", q2: "false", q3: "" });
  const submitted = await request(`/api/attempts/${attempt._id}/submit`, "POST", { answers: { q3: "  THE   Moon " } }, student);
  assert.equal(submitted.status, 200);
  assert.equal(submitted.data.status, "SUBMITTED"); assert.equal(submitted.data.score, 7); assert.equal(submitted.data.points, 10);
  assert.deepEqual(submitted.data.responses.map((r: { correct: boolean }) => r.correct), [true, false, true]);
  assert.equal(submitted.data.correctAnswersShown, true);
  assert.equal((await request(`/api/attempts/${attempt._id}/submit`, "POST", { answers: { q2: "true" } }, student)).data.score, 7);
  assert.equal((await request(`/api/attempts/${attempt._id}`, "PUT", { answers: { q2: "true" } }, student)).status, 409);
  const stored = await mongoose.connection.collection("quiz_attempts").findOne({ _id: attempt._id } as never);
  assert.equal(stored?.score, 7); assert.equal(stored?.status, "SUBMITTED");
  const latest = (await request(`/api/quizzes/${quiz._id}/attempts/latest`, "GET", undefined, student)).data;
  assert.equal(latest._id, attempt._id); assert.equal(latest.score, 7);
  assert.equal(latest.questions.find((q: { _id: string }) => q._id === "q1").choices.find((c: { _id: string }) => c._id === "b").correct, true);
  assert.equal((await request(`/api/quizzes/${quiz._id}/attempts`, "POST", { accessCode: "orbit" }, student)).status, 403);
  const listed = (await request("/api/courses/RS101/quizzes", "GET", undefined, student)).data.find((q: { _id: string }) => q._id === quiz._id);
  assert.equal(listed.attempts.used, 1); assert.equal(listed.attempts.lastScore, 7); assert.equal(listed.attempts.lastPoints, 10);
  assert.equal((await request(`/api/quizzes/${quiz._id}/attempts/latest`, "GET", undefined, otherStudent)).status, 404);
  assert.equal((await request(`/api/quizzes/${quiz._id}/attempts`, "GET", undefined, student)).status, 404);
  await request(`/api/quizzes/${quiz._id}`, "DELETE", undefined, faculty);
  assert.equal(await mongoose.connection.collection("quiz_attempts").countDocuments({ quiz: quiz._id }), 0);
});

test("attempt limits, availability windows, and hidden answers follow the quiz settings", async () => {
  const quiz = await createQuiz({ multipleAttempts: true, howManyAttempts: 2, showCorrectAnswers: "NEVER", timeLimit: 0 });
  for (const expected of [1, 2]) {
    const attempt = (await request(`/api/quizzes/${quiz._id}/attempts`, "POST", {}, otherStudent)).data;
    assert.equal(attempt.number, expected); assert.equal(attempt.deadline, null);
    const result = (await request(`/api/attempts/${attempt._id}/submit`, "POST", { answers: { q1: "b", q2: "true", q3: "moon" } }, otherStudent)).data;
    assert.equal(result.score, 10); assert.equal(result.correctAnswersShown, false);
    assert.ok(!JSON.stringify(result.questions).includes('"correct"') && !JSON.stringify(result.questions).includes("the moon"));
    assert.deepEqual(result.responses.map((r: { correct: boolean }) => r.correct), [true, true, true]);
  }
  assert.equal((await request(`/api/quizzes/${quiz._id}/attempts`, "POST", {}, otherStudent)).status, 403);
  const [first, last] = (await mongoose.connection.collection("quiz_attempts").find({ quiz: quiz._id }).sort({ number: 1 }).toArray()).map((a) => String(a._id));
  assert.equal((await request(`/api/attempts/${first}/submit`, "POST", {}, otherStudent)).status, 409);
  assert.equal((await request(`/api/attempts/${last}/submit`, "POST", {}, otherStudent)).status, 200);
  const future = await createQuiz({ availableDate: new Date(Date.now() + 86_400_000).toISOString() });
  assert.equal((await request(`/api/quizzes/${future._id}/attempts`, "POST", {}, student)).status, 403);
  const closed = await createQuiz({ availableDate: "2020-01-01T00:00:00.000Z", dueDate: "2020-01-02T00:00:00.000Z", untilDate: "2020-01-03T00:00:00.000Z" });
  assert.equal((await request(`/api/quizzes/${closed._id}/attempts`, "POST", {}, student)).status, 403);
  const empty = await createQuiz({ questions: [] });
  assert.equal((await request(`/api/quizzes/${empty._id}/attempts`, "POST", {}, student)).status, 400);
  for (const id of [quiz._id, future._id, closed._id, empty._id]) await request(`/api/quizzes/${id}`, "DELETE", undefined, faculty);
});

test("faculty preview is graded on the server but never stored; students cannot preview", async () => {
  const quiz = await createQuiz({ published: false, availableDate: new Date(Date.now() + 86_400_000).toISOString() });
  const preview = await request(`/api/quizzes/${quiz._id}/preview`, "POST", { answers: { q1: "a", q2: "true", q3: "MOON" } }, faculty);
  assert.equal(preview.status, 200);
  assert.equal(preview.data.score, 6); assert.equal(preview.data.points, 10); assert.equal(preview.data.correctAnswersShown, true);
  assert.deepEqual(preview.data.responses.map((r: { correct: boolean }) => r.correct), [false, true, true]);
  assert.equal(preview.data.questions[0].choices.find((c: { _id: string }) => c._id === "b").correct, true);
  assert.equal((await request(`/api/quizzes/${quiz._id}/attempts`, "POST", {}, faculty)).status, 403);
  assert.equal((await request(`/api/quizzes/${quiz._id}/preview`, "POST", { answers: {} }, student)).status, 403);
  assert.equal((await request(`/api/quizzes/${quiz._id}/preview`, "POST", { answers: {} })).status, 401);
  assert.equal(await mongoose.connection.collection("quiz_attempts").countDocuments({ quiz: quiz._id }), 0);
  await request(`/api/quizzes/${quiz._id}`, "DELETE", undefined, faculty);
});

test("an expired attempt is graded from the answers saved before the deadline", async () => {
  const quiz = await createQuiz({ timeLimit: 5 });
  const attempt = (await request(`/api/quizzes/${quiz._id}/attempts`, "POST", {}, student)).data;
  await request(`/api/attempts/${attempt._id}`, "PUT", { answers: { q1: "b" } }, student);
  await mongoose.connection.collection("quiz_attempts").updateOne({ _id: attempt._id } as never, { $set: { deadline: new Date(Date.now() - 5 * 60_000) } });
  assert.equal((await request(`/api/attempts/${attempt._id}`, "PUT", { answers: { q2: "true" } }, student)).status, 409);
  const late = (await request(`/api/attempts/${attempt._id}/submit`, "POST", { answers: { q2: "true", q3: "moon" } }, student)).data;
  assert.equal(late.status, "SUBMITTED"); assert.equal(late.score, 4);
  await request(`/api/quizzes/${quiz._id}`, "DELETE", undefined, faculty);
});

test("concurrent starts create one attempt, and deleting a course removes its quizzes and attempts", async () => {
  const course = (await request("/api/courses", "POST", { name: "Quiz cascade course" }, faculty)).data;
  const quiz = (await request(`/api/courses/${course._id}/quizzes`, "POST", { title: "Cascade", questions: questions(), published: true }, faculty)).data;
  assert.equal((await request(`/api/courses/${course._id}/quizzes`, "GET", undefined, student)).status, 403);
  await request(`/api/users/123/courses/${course._id}`, "POST", undefined, faculty);
  const starts = await Promise.all([1, 2, 3].map(() => request(`/api/quizzes/${quiz._id}/attempts`, "POST", {}, student)));
  assert.ok(starts.every((s) => s.status === 200));
  assert.equal(new Set(starts.map((s) => s.data._id)).size, 1);
  assert.equal(await mongoose.connection.collection("quiz_attempts").countDocuments({ quiz: quiz._id }), 1);
  assert.equal((await request(`/api/courses/${course._id}/quizzes`, "GET", undefined, otherFaculty)).status, 200);
  await request(`/api/courses/${course._id}`, "DELETE", undefined, faculty);
  assert.equal(await mongoose.connection.collection("quizzes").countDocuments({ course: course._id }), 0);
  assert.equal(await mongoose.connection.collection("quiz_attempts").countDocuments({ course: course._id }), 0);
});
