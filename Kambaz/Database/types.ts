export interface Course {
  _id: string;
  name: string;
  number: string;
  description: string;
  startDate: string;
  endDate: string;
  department: string;
  credits: number;
  image: string;
  term: string;
}
export interface Lesson { _id: string; name: string; description: string; module: string }
export interface Module { _id: string; name: string; description: string; course: string; lessons: Lesson[] }
export interface Assignment {
  _id: string; course: string; title: string; description: string; points: number;
  due: string; available: string; until?: string; notes?: string; group?: string;
  gradeAs?: string; submissionType?: string; assignTo?: string; options?: string[];
}
export interface User {
  _id: string; username: string; firstName: string; lastName: string; email: string;
  dob: string; role: string; loginId: string; section: string; lastActivity: string;
  totalActivity: string; passwordHash: string;
}
export type PublicUser = Omit<User, "passwordHash">;
export interface Enrollment { _id: string; user: string; course: string }
export type QuestionType = "MULTIPLE_CHOICE" | "TRUE_FALSE" | "FILL_IN_BLANK";
export interface Choice { _id: string; text: string; correct: boolean }
export interface Question {
  _id: string; type: QuestionType; title: string; points: number; question: string;
  choices: Choice[]; answers: string[];
}
export interface Quiz {
  _id: string; course: string; title: string; description: string;
  quizType: string; assignmentGroup: string; points: number;
  shuffleAnswers: boolean; timeLimit: number; multipleAttempts: boolean; howManyAttempts: number;
  showCorrectAnswers: string; accessCode: string; oneQuestionAtATime: boolean;
  webcamRequired: boolean; lockQuestionsAfterAnswering: boolean;
  dueDate: string; availableDate: string; untilDate: string;
  published: boolean; questions: Question[];
}
export interface QuizResponse { question: string; answer: string; correct: boolean; points: number }
export interface Attempt {
  _id: string; quiz: string; course: string; user: string; number: number;
  status: "IN_PROGRESS" | "SUBMITTED";
  startedAt: Date; deadline: Date | null; submittedAt: Date | null;
  questions: Question[]; responses: QuizResponse[]; score: number; points: number;
}
