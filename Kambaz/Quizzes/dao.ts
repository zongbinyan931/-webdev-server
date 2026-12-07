import type { PublicUser, Quiz } from "../Database/types";
import { checkCourse, checkCourseMember, found, HttpError, isFaculty } from "../../http";
import model from "./model";
import attempts from "../Attempts/model";
import { checkDates, cleanQuiz, defaults, totalPoints } from "./validation";

/** Quiz fields a student may see before taking the quiz: no questions, answer keys or access code. */
export function studentView(quiz: Quiz) {
  const { questions, accessCode, ...rest } = quiz;
  return { ...rest, questionCount: questions.length, requiresAccessCode: !!accessCode };
}
const facultySummary = (quiz: Quiz) => {
  const { questions, ...rest } = quiz;
  return { ...rest, questionCount: questions.length };
};

export default function QuizzesDao() {
  /** Loads a quiz the user may open: students only see published quizzes of courses they take. */
  async function forUser(id: string, user: PublicUser) {
    const quiz = found(await model.findById(id).lean(), "Quiz");
    if (!isFaculty(user)) {
      if (!quiz.published) throw new HttpError(404, "Quiz not found.");
      await checkCourseMember(user, quiz.course);
    }
    return quiz;
  }
  return {
    forUser,
    forCourse: async (cid: string, user: PublicUser) => {
      await checkCourse(cid);
      await checkCourseMember(user, cid);
      const faculty = isFaculty(user);
      return (await model.find({ course: cid, ...(faculty ? {} : { published: true }) }).lean())
        .map((quiz) => faculty ? facultySummary(quiz) : studentView(quiz));
    },
    create: async (cid: string, input: Record<string, unknown>) => {
      await checkCourse(cid);
      const quiz = { ...defaults(cid), ...cleanQuiz(input) };
      quiz.points = totalPoints(quiz.questions);
      checkDates(quiz);
      return (await model.create(quiz)).toObject();
    },
    update: async (id: string, input: Record<string, unknown>) => {
      const quiz = found(await model.findById(id).lean(), "Quiz");
      const changes = cleanQuiz(input);
      if (changes.questions) changes.points = totalPoints(changes.questions);
      checkDates({ ...quiz, ...changes });
      return found(await model.findByIdAndUpdate(id, { $set: changes }, { returnDocument: "after", runValidators: true }).lean(), "Quiz");
    },
    remove: async (id: string) => {
      found(await model.findByIdAndDelete(id), "Quiz");
      await attempts.deleteMany({ quiz: id });
    },
  };
}
