/** Local calendar date, format yyyy-MM-dd. */
export type ISODate = string;

export interface Settings {
  id: 'main';
  examName: string;
  examDate: ISODate;
  startDate: ISODate;
  /** Last day of each phase (inclusive). Final week runs phase3End+1 .. examDate-1. */
  phase1End: ISODate;
  phase2End: ISODate;
  phase3End: ISODate;
  /** 0 = Sunday ... 6 = Saturday. */
  restWeekdays: number[];
  parentPin: string;
  setupDone: boolean;
  /** Minutes per problem in timed sets. */
  mockMinutesPerProblem?: number;
  /** Daily reminder time, HH:mm. */
  reminderTime?: string;
  /** Android app: show a daily notification at reminderTime. */
  notifyDaily?: boolean;
  /** Learning path: daily XP goal (default 50) and sound effects (default on). */
  dailyGoalXp?: number;
  sound?: boolean;
  /** Last time a backup was exported (ms). */
  lastBackupAt?: number;
  /** 'plan' = an imported study plan drives Today; 'auto' (default) = daily quota. */
  planMode?: 'auto' | 'plan';
  /** Phase names/goals from an imported plan (replaces the built-in labels). */
  phaseLabels?: { name: string; goal?: string }[];
  profile?: Profile;
}

export interface Profile {
  studentName?: string;
  teacherName?: string;
  school?: string;
  /** Target total score in the real exam (e.g. out of 200). */
  targetScore?: number | null;
}

export interface Subject {
  id?: number;
  /** Stable id from an imported plan/bank (math, thai, science, english, social). */
  key?: string;
  name: string;
  color: string;
  order: number;
}

export interface Topic {
  id?: number;
  subjectId: number;
  /** Stable set id from an imported plan/bank (e.g. prep-math-04, pretest-math-1). */
  key?: string;
  kind?: 'chapter' | 'pretest' | 'mock' | 'extra';
  /** Bank 1.2: the chapter this set belongs to on the learning path (basic/practice sets). */
  chapterKey?: string;
  level?: 'basic' | 'practice' | 'exam';
  name: string;
  order: number;
  problemCount: number;
  summaryRead: boolean;
}

export type MistakeReason = 'concept' | 'careless' | 'time' | 'misread';
export type Result = 'correct' | 'wrong';

export interface Attempt {
  id?: number;
  topicId: number;
  problemNo: number;
  date: ISODate;
  result: Result;
  reason?: MistakeReason;
  isReview: boolean;
  createdAt: number;
}

/**
 * done      = correct on first try, no review needed
 * wrong     = got it wrong, waiting for first review
 * reviewing = passed at least one review, more to go
 * mastered  = passed all reviews
 */
export type ProblemStatus = 'done' | 'wrong' | 'reviewing' | 'mastered';

export interface ProblemState {
  key: string; // `${topicId}:${problemNo}`
  topicId: number;
  problemNo: number;
  status: ProblemStatus;
  box: number;
  nextReview: ISODate | null;
  firstDate: ISODate;
  lastDate: ISODate;
  firstResult: Result;
  attempts: number;
  wrongCount: number;
  lastReason?: MistakeReason;
}

export interface DailyLog {
  date: ISODate;
  minutes: number;
  note?: string;
}

/** Student's own note on a problem (e.g. the key idea from the solution). Kept apart from derived state. */
export interface ProblemNote {
  key: string; // `${topicId}:${problemNo}`
  topicId: number;
  text: string;
  updatedAt: number;
  /** Flagged to ask the teacher on Saturday. */
  askTeacher?: boolean;
}

export interface MockItem {
  subjectId: number;
  topicId: number;
  problemNo: number;
}

export interface MockResult {
  result: Result;
  reason?: MistakeReason;
}

/** A timed mixed-subject practice set. */
export interface MockSet {
  id?: number;
  date: ISODate;
  status: 'active' | 'done';
  startedAt: number;
  limitSec: number;
  /** When the student stopped the clock (finished or time ran out). */
  stoppedAt?: number;
  items: MockItem[];
  results?: MockResult[];
}

/** A plan task marked done by hand (tasks with a problem range also complete automatically). */
export interface TaskDone {
  taskId: string;
  doneAt: number;
}

/** One of the plan's mock exams (สอบจำลอง): score per subject key. */
export interface MockExam {
  n: number;
  date: ISODate;
  scores: Record<string, number | null>;
  minutes?: number | null;
  focus?: string;
  /** Guided timer start (ms), if the student used it. */
  timerStartedAt?: number;
}

/** A question from an imported bank. Linked to a topic through `setKey` = Topic.key. */
/** choice/multi/short/open come from the book; flash/tf/match/fill/order are quick exercises (1.3). */
export type QuestionType = 'choice' | 'multi' | 'short' | 'open' | 'flash' | 'tf' | 'match' | 'fill' | 'order';
export const QUICK_TYPES: readonly QuestionType[] = ['flash', 'tf', 'match', 'fill', 'order'];

export interface Question {
  key: string; // `${setKey}:${no}`
  setKey: string;
  no: number;
  type: QuestionType;
  text: string;
  choices?: (string | { text?: string; image?: string })[];
  /** choice: 1-based index · multi: indexes · short: text · tf: true/false · fill: one word per blank · null: self-graded. */
  answer: number | number[] | string | string[] | boolean | null;
  /** flash: the back of the card. */
  back?: string;
  /** match: pairs to connect (3–6). */
  pairs?: { left: string; right: string }[];
  /** order: the items in the correct order (shuffled on screen). */
  items?: string[];
  /** fill: extra wrong words for the word bank. */
  bank?: string[];
  /** 'rich' = **bold**, __underline__, *italic*, $LaTeX$ */
  format?: 'plain' | 'rich';
  points?: number;
  tags?: string[];
  /** Where to find it in the book, e.g. "เตรียมสอบ ป.6 · หน้า 336". */
  source?: string;
  audio?: string;
  solution?: string;
  topic?: string;
  passageId?: string;
  image?: string;
  needsReview?: boolean;
  reviewNote?: string;
}

export interface Passage {
  id: string;
  text: string;
  image?: string;
  audio?: string;
  format?: 'plain' | 'rich';
}

/** Image or audio bytes from a question bank (kept as ArrayBuffer; used through an object URL). */
export interface Figure {
  id: string; // path inside the bank zip, e.g. figures/prep-math-04-012.png or audio/eng-01.mp3
  mime: string;
  data: ArrayBuffer;
}

export interface PlanMeta {
  id: 'main';
  importedAt: number;
  plan: import('./plan/planSchema').PlanFile;
}

/** Summary cards for a chapter (bank 1.2 `lessons`), shown as the "สรุป" step on the path. */
export interface LessonCards {
  id: string;
  chapter: string;
  subject: string;
  title: string;
  cards: { title?: string; text: string; image?: string; format?: 'plain' | 'rich' }[];
}

/** Best result of one step on the learning path. */
export interface LessonResult {
  key: string; // `${chapterKey}:${stepId}`
  stars: number; // 1–3
  correct: number;
  total: number;
  xp: number;
  completedAt: number;
}

/** XP earned per day (daily goal, streak of goal days). */
export interface XpDay {
  date: ISODate;
  xp: number;
}

export interface BadgeUnlock {
  id: string;
  unlockedAt: number;
}
