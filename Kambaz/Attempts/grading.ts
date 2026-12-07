import { randomInt } from "node:crypto";
import type { Question, QuizResponse } from "../Database/types";

export const normalize = (value: string) => value.trim().replace(/\s+/g, " ").toLowerCase();
export function isCorrect(question: Question, answer: string) {
  if (!answer) return false;
  if (question.type === "FILL_IN_BLANK") return question.answers.some((a) => normalize(a) === normalize(answer));
  return question.choices.some((c) => c.correct && c._id === answer);
}
/** Grades every question of the attempt snapshot; unanswered questions earn no points. */
export function grade(questions: Question[], answers: Map<string, string>) {
  const responses: QuizResponse[] = questions.map((q) => {
    const answer = answers.get(q._id) ?? "";
    const correct = isCorrect(q, answer);
    return { question: q._id, answer, correct, points: correct ? q.points : 0 };
  });
  return { responses, score: responses.reduce((s, r) => s + r.points, 0), points: questions.reduce((s, q) => s + q.points, 0) };
}
export function shuffle<T>(items: T[]) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
/** Removes answer keys unless the viewer may see the correct answers. */
export function publicQuestion(question: Question, reveal = false) {
  if (reveal) return question;
  return { ...question, choices: question.choices.map(({ _id, text }) => ({ _id, text })), answers: [] };
}
/** Keeps only answers that belong to the attempt; choice answers must name one of the question's choices, and "" clears an answer. */
export function cleanAnswers(questions: Question[], input: unknown) {
  const answers = new Map<string, string>();
  if (!input || typeof input !== "object" || Array.isArray(input)) return answers;
  for (const q of questions) {
    const value = (input as Record<string, unknown>)[q._id];
    if (typeof value !== "string") continue;
    const answer = value.slice(0, 500);
    if (!answer || q.type === "FILL_IN_BLANK" || q.choices.some((c) => c._id === answer)) answers.set(q._id, answer);
  }
  return answers;
}
