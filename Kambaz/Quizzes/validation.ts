import { randomUUID } from "node:crypto";
import sanitizeHtml from "sanitize-html";
import type { Choice, Question, QuestionType, Quiz } from "../Database/types";
import { HttpError, numberValue, requireText } from "../../http";
import { ASSIGNMENT_GROUPS, QUESTION_TYPES, QUIZ_TYPES, SHOW_CORRECT_ANSWERS } from "./schema";

const HTML_OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: ["p", "br", "strong", "b", "em", "i", "u", "s", "del", "strike", "code", "pre", "blockquote",
    "ul", "ol", "li", "h1", "h2", "h3", "h4", "h5", "h6", "hr", "a", "sub", "sup"],
  allowedAttributes: { a: ["href", "target", "rel"], ol: ["start"] },
  allowedSchemes: ["http", "https", "mailto"],
  transformTags: { a: sanitizeHtml.simpleTransform("a", { target: "_blank", rel: "noopener noreferrer nofollow" }) },
};
const TRUE_FALSE: Choice[] = [{ _id: "true", text: "True", correct: true }, { _id: "false", text: "False", correct: false }];

export function html(value: unknown, label: string, max = 20000) {
  if (typeof value !== "string") throw new HttpError(400, `${label} must be text.`);
  if (value.length > max) throw new HttpError(400, `${label} is too long.`);
  return sanitizeHtml(value, HTML_OPTIONS);
}
function text(value: unknown, label: string, max: number) {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string") throw new HttpError(400, `${label} must be text.`);
  if (value.trim().length > max) throw new HttpError(400, `${label} is too long.`);
  return value.trim();
}
function flag(value: unknown, label: string) {
  if (typeof value === "boolean") return value;
  throw new HttpError(400, `${label} must be true or false.`);
}
function oneOf(value: unknown, allowed: string[], label: string) {
  if (typeof value === "string" && allowed.includes(value)) return value;
  throw new HttpError(400, `${label} is not valid.`);
}
function integer(value: unknown, label: string, min: number, max: number) {
  const result = numberValue(value, label);
  if (!Number.isInteger(result) || result < min || result > max) throw new HttpError(400, `${label} must be a whole number from ${min} to ${max}.`);
  return result;
}
function date(value: unknown, label: string) {
  if (value === "" || value === null) return "";
  if (typeof value !== "string" || Number.isNaN(Date.parse(value))) throw new HttpError(400, `${label} is not a valid date.`);
  return new Date(value).toISOString();
}

export function defaults(course: string): Quiz {
  return {
    _id: randomUUID(), course, title: "Unnamed Quiz", description: "", quizType: "GRADED_QUIZ",
    assignmentGroup: "QUIZZES", points: 0, shuffleAnswers: true, timeLimit: 20, multipleAttempts: false,
    howManyAttempts: 1, showCorrectAnswers: "IMMEDIATELY", accessCode: "", oneQuestionAtATime: true,
    webcamRequired: false, lockQuestionsAfterAnswering: false, dueDate: "", availableDate: "", untilDate: "",
    published: false, questions: [],
  };
}

/** Validates the quiz fields present in the request; absent fields are left unchanged. */
export function cleanQuiz(input: Record<string, unknown>): Partial<Quiz> {
  const result: Partial<Quiz> = {};
  if (input.title !== undefined) {
    result.title = requireText(input.title, "Quiz title");
    if (result.title.length > 200) throw new HttpError(400, "Quiz title is too long.");
  }
  if (input.description !== undefined) result.description = html(input.description, "Description");
  if (input.quizType !== undefined) result.quizType = oneOf(input.quizType, QUIZ_TYPES, "Quiz type");
  if (input.assignmentGroup !== undefined) result.assignmentGroup = oneOf(input.assignmentGroup, ASSIGNMENT_GROUPS, "Assignment group");
  if (input.showCorrectAnswers !== undefined) result.showCorrectAnswers = oneOf(input.showCorrectAnswers, SHOW_CORRECT_ANSWERS, "Show correct answers");
  for (const [key, label] of [["shuffleAnswers", "Shuffle answers"], ["multipleAttempts", "Multiple attempts"],
    ["oneQuestionAtATime", "One question at a time"], ["webcamRequired", "Webcam required"],
    ["lockQuestionsAfterAnswering", "Lock questions after answering"], ["published", "Published"]] as const)
    if (input[key] !== undefined) result[key] = flag(input[key], label);
  if (input.timeLimit !== undefined) result.timeLimit = integer(input.timeLimit, "Time limit", 0, 1440);
  if (input.howManyAttempts !== undefined) result.howManyAttempts = integer(input.howManyAttempts, "Number of attempts", 1, 100);
  if (input.accessCode !== undefined) result.accessCode = text(input.accessCode, "Access code", 64);
  for (const [key, label] of [["dueDate", "Due date"], ["availableDate", "Available date"], ["untilDate", "Until date"]] as const)
    if (input[key] !== undefined) result[key] = date(input[key], label);
  if (input.questions !== undefined) result.questions = cleanQuestions(input.questions);
  return result;
}

export function cleanQuestions(input: unknown): Question[] {
  if (!Array.isArray(input)) throw new HttpError(400, "Questions must be a list.");
  if (input.length > 100) throw new HttpError(400, "A quiz can have at most 100 questions.");
  const ids = new Set<string>();
  return input.map((raw, index) => {
    const label = `Question ${index + 1}`;
    if (!raw || typeof raw !== "object") throw new HttpError(400, `${label} is not valid.`);
    const q = raw as Record<string, unknown>;
    let _id = typeof q._id === "string" && q._id.trim() ? q._id.trim() : randomUUID();
    if (ids.has(_id)) _id = randomUUID();
    ids.add(_id);
    const type = (q.type === undefined ? "MULTIPLE_CHOICE" : oneOf(q.type, QUESTION_TYPES, `${label} type`)) as QuestionType;
    const points = q.points === undefined ? 0 : numberValue(q.points, `${label} points`);
    if (points < 0 || points > 1000) throw new HttpError(400, `${label} points must be from 0 to 1000.`);
    const question: Question = {
      _id, type, points, title: text(q.title, `${label} title`, 200),
      question: q.question === undefined ? "" : html(q.question, `${label} text`), choices: [], answers: [],
    };
    const choices = Array.isArray(q.choices) ? q.choices.filter((c) => c && typeof c === "object") as Record<string, unknown>[] : [];
    if (type === "MULTIPLE_CHOICE") {
      if (choices.length < 2 || choices.length > 20) throw new HttpError(400, `${label} needs 2 to 20 choices.`);
      const choiceIds = new Set<string>();
      question.choices = choices.map((c) => {
        let id = typeof c._id === "string" && c._id.trim() ? c._id.trim() : randomUUID();
        if (choiceIds.has(id)) id = randomUUID();
        choiceIds.add(id);
        return { _id: id, text: text(c.text, `${label} choice`, 1000), correct: c.correct === true };
      });
      if (question.choices.some((c) => !c.text)) throw new HttpError(400, `${label}: every choice needs text.`);
      if (question.choices.filter((c) => c.correct).length !== 1) throw new HttpError(400, `${label} needs exactly one correct choice.`);
    } else if (type === "TRUE_FALSE") {
      const isTrue = choices.find((c) => c._id === "true")?.correct ?? !(choices.find((c) => c._id === "false")?.correct ?? false);
      question.choices = TRUE_FALSE.map((c) => ({ ...c, correct: c._id === "true" ? isTrue === true : isTrue !== true }));
    } else {
      const seen = new Set<string>();
      question.answers = (Array.isArray(q.answers) ? q.answers : [])
        .map((a) => text(a, `${label} answer`, 500))
        .filter((a) => a && !seen.has(a.toLowerCase()) && seen.add(a.toLowerCase()));
      if (!question.answers.length) throw new HttpError(400, `${label} needs at least one correct answer.`);
      if (question.answers.length > 20) throw new HttpError(400, `${label} can have at most 20 answers.`);
    }
    return question;
  });
}

export function checkDates(quiz: Pick<Quiz, "dueDate" | "availableDate" | "untilDate">) {
  const [due, available, until] = [quiz.dueDate, quiz.availableDate, quiz.untilDate].map((d) => d ? Date.parse(d) : NaN);
  if (available > until) throw new HttpError(400, "The available date must be before the until date.");
  if (available > due) throw new HttpError(400, "The due date must be after the available date.");
  if (due > until) throw new HttpError(400, "The due date must be before the until date.");
}

export const totalPoints = (questions: Question[]) => questions.reduce((sum, q) => sum + q.points, 0);
