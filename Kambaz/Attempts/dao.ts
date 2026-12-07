import { randomUUID } from "node:crypto";
import type { Attempt, PublicUser, Quiz } from "../Database/types";
import { found, HttpError, isFaculty } from "../../http";
import model from "./model";
import quizzes from "../Quizzes/model";
import { totalPoints } from "../Quizzes/validation";
import { cleanAnswers, grade, publicQuestion, shuffle } from "./grading";

/** Submissions are accepted this long after the deadline to absorb network delay. */
const GRACE_MS = 60_000;
export const allowedAttempts = (quiz: Pick<Quiz, "multipleAttempts" | "howManyAttempts">) => quiz.multipleAttempts ? quiz.howManyAttempts : 1;
const savedAnswers = (attempt: Attempt) => new Map(attempt.responses.map((r) => [r.question, r.answer]));
const expired = (attempt: Attempt) => attempt.status === "IN_PROGRESS" && !!attempt.deadline && Date.now() > new Date(attempt.deadline).getTime() + GRACE_MS;
function revealAnswers(quiz: Quiz, user: PublicUser) {
  if (isFaculty(user) || quiz.showCorrectAnswers === "IMMEDIATELY") return true;
  return quiz.showCorrectAnswers === "AFTER_DUE_DATE" && (!quiz.dueDate || Date.now() > Date.parse(quiz.dueDate));
}
/** What the quiz taker sees while answering: the attempt's questions without answer keys and the saved answers. */
function takeView(attempt: Attempt) {
  const { questions, responses: _responses, score: _score, ...rest } = attempt;
  return {
    ...rest, serverTime: new Date(), questions: questions.map((q) => publicQuestion(q)),
    answers: Object.fromEntries(savedAnswers(attempt)),
  };
}
function resultView(attempt: Attempt, quiz: Quiz, user: PublicUser) {
  const reveal = revealAnswers(quiz, user);
  return { ...attempt, questions: attempt.questions.map((q) => publicQuestion(q, reveal)), correctAnswersShown: reveal };
}

export default function AttemptsDao() {
  async function finalize(attempt: Attempt, answers: Map<string, string>, submittedAt: Date) {
    const graded = grade(attempt.questions, answers);
    const saved = await model.findOneAndUpdate({ _id: attempt._id, status: "IN_PROGRESS" },
      { $set: { status: "SUBMITTED", submittedAt, ...graded } }, { returnDocument: "after" }).lean();
    return saved ?? found(await model.findById(attempt._id).lean(), "Attempt");
  }
  /** Grades an attempt whose time ran out using the answers saved before the deadline. */
  const settle = async (attempt: Attempt) => expired(attempt) ? finalize(attempt, savedAnswers(attempt), new Date(attempt.deadline!)) : attempt;
  async function openAttempt(quiz: string, user: string) {
    const open = await model.findOne({ quiz, user, status: "IN_PROGRESS" }).lean();
    return open ? settle(open) : null;
  }
  async function owned(id: string, user: PublicUser) {
    const attempt = await model.findById(id).lean();
    if (!attempt || attempt.user !== user._id) throw new HttpError(404, "Attempt not found.");
    return attempt;
  }
  return {
    /** Resumes the user's open attempt, or starts a new one when the quiz rules allow it. */
    start: async (quiz: Quiz, user: PublicUser, accessCode: unknown) => {
      if (isFaculty(user)) throw new HttpError(403, "Faculty preview quizzes instead of taking them.");
      const open = await openAttempt(quiz._id, user._id);
      if (open?.status === "IN_PROGRESS") return takeView(open);
      const used = await model.countDocuments({ quiz: quiz._id, user: user._id });
      const now = Date.now();
      if (quiz.availableDate && now < Date.parse(quiz.availableDate)) throw new HttpError(403, "This quiz is not available yet.");
      if (quiz.untilDate && now > Date.parse(quiz.untilDate)) throw new HttpError(403, "This quiz is closed.");
      if (used >= allowedAttempts(quiz)) {
        // A concurrent request may have just opened the attempt that used up the limit: resume it instead.
        const current = await model.findOne({ quiz: quiz._id, user: user._id, status: "IN_PROGRESS" }).lean();
        if (current) return takeView(current);
        throw new HttpError(403, "You have no attempts left for this quiz.");
      }
      if (quiz.accessCode && (typeof accessCode === "string" ? accessCode.trim() : "") !== quiz.accessCode)
        throw new HttpError(403, "The access code is incorrect.");
      if (!quiz.questions.length) throw new HttpError(400, "This quiz has no questions yet.");
      const startedAt = new Date();
      let deadline = quiz.timeLimit > 0 ? new Date(startedAt.getTime() + quiz.timeLimit * 60_000) : null;
      if (quiz.untilDate && (!deadline || Date.parse(quiz.untilDate) < deadline.getTime())) deadline = new Date(quiz.untilDate);
      const questions = quiz.questions.map((q) => q.type === "MULTIPLE_CHOICE" && quiz.shuffleAnswers ? { ...q, choices: shuffle(q.choices) } : q);
      try {
        const attempt = await model.create({
          _id: randomUUID(), quiz: quiz._id, course: quiz.course, user: user._id, number: used + 1, status: "IN_PROGRESS",
          startedAt, deadline, submittedAt: null, questions, responses: [], score: 0, points: totalPoints(questions),
        });
        return takeView(attempt.toObject());
      } catch (error) {
        if ((error as { code?: number }).code !== 11000) throw error;
        const current = await model.findOne({ quiz: quiz._id, user: user._id, status: "IN_PROGRESS" }).lean();
        if (current) return takeView(current);
        throw new HttpError(409, "Another attempt was started at the same time. Please try again.");
      }
    },
    save: async (id: string, user: PublicUser, input: unknown) => {
      const attempt = await owned(id, user);
      if (attempt.status !== "IN_PROGRESS") throw new HttpError(409, "This attempt was already submitted.");
      if (expired(attempt)) { await settle(attempt); throw new HttpError(409, "Time is up. Your saved answers were submitted."); }
      const answers = new Map([...savedAnswers(attempt), ...cleanAnswers(attempt.questions, input)]);
      const responses = attempt.questions.map((q) => ({ question: q._id, answer: answers.get(q._id) ?? "", correct: false, points: 0 }));
      const result = await model.updateOne({ _id: id, status: "IN_PROGRESS" }, { $set: { responses } });
      if (!result.matchedCount) throw new HttpError(409, "This attempt was already submitted.");
      return { savedAt: new Date() };
    },
    /** Grades on the server; answers sent after the deadline and grace period are ignored. */
    submit: async (id: string, user: PublicUser, input: unknown) => {
      const attempt = await owned(id, user);
      const quiz = found(await quizzes.findById(attempt.quiz).lean(), "Quiz");
      if (attempt.status === "SUBMITTED") {
        const latest = await model.findOne({ quiz: attempt.quiz, user: user._id, status: "SUBMITTED" }, { _id: 1 }).sort({ number: -1 }).lean();
        if (latest?._id !== attempt._id) throw new HttpError(409, "Only your last attempt can be viewed.");
        return resultView(attempt, quiz, user);
      }
      const late = expired(attempt);
      const answers = late ? savedAnswers(attempt) : new Map([...savedAnswers(attempt), ...cleanAnswers(attempt.questions, input)]);
      return resultView(await finalize(attempt, answers, late ? new Date(attempt.deadline!) : new Date()), quiz, user);
    },
    latest: async (quiz: Quiz, user: PublicUser) => {
      await openAttempt(quiz._id, user._id);
      const attempt = found(await model.findOne({ quiz: quiz._id, user: user._id, status: "SUBMITTED" }).sort({ number: -1 }).lean(), "Submitted attempt");
      return resultView(attempt, quiz, user);
    },
    /** Grades a faculty preview of the current questions without storing anything. */
    preview: (quiz: Quiz, input: unknown) => ({
      ...grade(quiz.questions, cleanAnswers(quiz.questions, input)), questions: quiz.questions, correctAnswersShown: true,
    }),
    /** Attempt counts and the latest score for each quiz, for list and details screens. */
    summaries: async (list: Pick<Quiz, "_id" | "multipleAttempts" | "howManyAttempts">[], user: PublicUser) => {
      const ids = list.map((q) => q._id);
      for (const open of await model.find({ quiz: { $in: ids }, user: user._id, status: "IN_PROGRESS" }).lean()) await settle(open);
      const docs = await model.find({ quiz: { $in: ids }, user: user._id }, { questions: 0, responses: 0 }).sort({ number: 1 }).lean();
      return new Map(list.map((quiz) => {
        const mine = docs.filter((a) => a.quiz === quiz._id);
        const last = mine.filter((a) => a.status === "SUBMITTED").at(-1);
        return [quiz._id, {
          used: mine.length, allowed: allowedAttempts(quiz), inProgress: mine.some((a) => a.status === "IN_PROGRESS"),
          lastScore: last?.score ?? null, lastPoints: last?.points ?? null, lastSubmittedAt: last?.submittedAt ?? null,
        }];
      }));
    },
  };
}
