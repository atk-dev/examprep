import type { LessonCards, LessonResult, ProblemState, Question, Topic } from '../types';

export type StepKind = 'learn' | 'basic' | 'practice' | 'test' | 'book';

export interface PathStep {
  /** Unique within the chapter; with the chapter key it names the lesson result. */
  id: string;
  key: string; // `${chapterKey}:${id}`
  kind: StepKind;
  title: string;
  chapterKey: string;
  /** Question steps: the set and problem numbers asked. */
  topicId?: number;
  nos?: number[];
  lessonId?: string;
  size: number;
  answered: number;
  done: boolean;
  stars: number; // 0 until done
  locked: boolean;
  current: boolean;
}

export interface PathUnit {
  chapterKey: string;
  topic: Topic;
  title: string;
  steps: PathStep[];
  doneSteps: number;
  crown: boolean;
}

export const LESSON_SIZE = 5;
export const TEST_SIZE = 10;

/** 1–3 stars from accuracy: 90%+ three, 70%+ two, otherwise one. */
export const starsFor = (correct: number, total: number) => (total === 0 ? 3 : correct / total >= 0.9 ? 3 : correct / total >= 0.7 ? 2 : 1);

const chunk = (nos: number[], n: number) => Array.from({ length: Math.ceil(nos.length / n) }, (_, i) => nos.slice(i * n, i * n + n));

interface Input {
  /** This subject's topics, all kinds (chapters, pretests, extras and chapter-linked sets). */
  topics: Topic[];
  questionsByTopic: Map<number, Map<number, Question>>;
  statesByTopic: Map<number, Map<number, ProblemState>>;
  lessons: LessonCards[];
  results: Map<string, LessonResult>;
}

/**
 * A subject's learning path: one unit per chapter, each with steps from easy to hard:
 * สรุป (summary cards) → พื้นฐาน (basic sets) → ฝึก (the book's questions, 5 at a time) → ด่านท้ายบท.
 * Sets without questions in the app become a single "book" step (mark ✓/✗ from the book).
 * Past practice counts: a question step is done once all its questions have been answered.
 * All chapters are open (free path); inside a chapter each step unlocks after the one before.
 */
export function buildPath({ topics, questionsByTopic, statesByTopic, lessons, results }: Input): PathUnit[] {
  const ordered = [...topics].sort((a, b) => a.order - b.order);
  const linked = (key: string, level: Topic['level']) => ordered.filter((t) => t.chapterKey === key && (t.level ?? 'practice') === level);
  const units: PathUnit[] = [];

  for (const topic of ordered.filter((t) => !t.chapterKey)) {
    const key = topic.key ?? `topic-${topic.id}`;
    const steps: Omit<PathStep, 'locked' | 'current'>[] = [];
    const answeredIn = (t: Topic, nos: number[]) => nos.filter((n) => statesByTopic.get(t.id!)?.has(n)).length;
    const questionStep = (kind: StepKind, id: string, title: string, t: Topic, nos: number[]) => {
      const stepKey = `${key}:${id}`;
      const answered = answeredIn(t, nos);
      const res = results.get(stepKey);
      const done = !!res || answered === nos.length;
      const states = statesByTopic.get(t.id!);
      const correct = nos.filter((n) => states?.get(n)?.firstResult === 'correct').length;
      steps.push({ id, key: stepKey, kind, title, chapterKey: key, topicId: t.id!, nos, size: nos.length, answered, done, stars: done ? res?.stars ?? starsFor(correct, nos.length) : 0 });
    };

    for (const l of lessons.filter((x) => x.chapter === key)) {
      const stepKey = `${key}:learn-${l.id}`;
      const res = results.get(stepKey);
      steps.push({ id: `learn-${l.id}`, key: stepKey, kind: 'learn', title: l.title, chapterKey: key, lessonId: l.id, size: l.cards.length, answered: res ? l.cards.length : 0, done: !!res, stars: res ? 3 : 0 });
    }
    for (const t of linked(key, 'basic')) {
      const nos = [...(questionsByTopic.get(t.id!)?.keys() ?? [])].sort((a, b) => a - b);
      chunk(nos, LESSON_SIZE).forEach((part, i, all) => questionStep('basic', `basic-${t.key}-${i}`, `พื้นฐาน${all.length > 1 ? ` ${i + 1}` : ''}`, t, part));
    }
    const own = [...(questionsByTopic.get(topic.id!)?.keys() ?? [])].sort((a, b) => a - b);
    if (own.length) {
      chunk(own, LESSON_SIZE).forEach((part, i) => questionStep('practice', `p-${i}`, `ฝึก ข้อ ${part[0]}–${part[part.length - 1]}`, topic, part));
    } else {
      const nos = Array.from({ length: topic.problemCount }, (_, i) => i + 1);
      const answered = answeredIn(topic, nos);
      steps.push({ id: 'book', key: `${key}:book`, kind: 'book', title: `ทำจากหนังสือ ${topic.problemCount} ข้อ`, chapterKey: key, topicId: topic.id!, nos, size: nos.length, answered, done: answered === nos.length, stars: answered === nos.length ? 3 : 0 });
    }
    for (const t of [...linked(key, 'practice'), ...linked(key, 'exam')]) {
      const nos = [...(questionsByTopic.get(t.id!)?.keys() ?? [])].sort((a, b) => a - b);
      chunk(nos, LESSON_SIZE).forEach((part, i) => questionStep('practice', `x-${t.key}-${i}`, `${t.name}${i ? ` ${i + 1}` : ''}`, t, part));
    }
    if (own.length >= LESSON_SIZE) {
      const stepKey = `${key}:test`;
      const res = results.get(stepKey);
      steps.push({ id: 'test', key: stepKey, kind: 'test', title: 'ด่านท้ายบท', chapterKey: key, topicId: topic.id!, nos: own, size: Math.min(TEST_SIZE, own.length), answered: res ? Math.min(TEST_SIZE, own.length) : 0, done: !!res, stars: res?.stars ?? 0 });
    }

    // Inside a chapter, a step opens when the one before it is done.
    const withLock: PathStep[] = steps.map((s, i) => ({ ...s, locked: i > 0 && !steps[i - 1].done, current: false }));
    const doneSteps = withLock.filter((s) => s.done).length;
    const test = withLock.find((s) => s.kind === 'test');
    units.push({
      chapterKey: key,
      topic,
      title: topic.name,
      steps: withLock,
      doneSteps,
      crown: doneSteps === withLock.length && withLock.length > 0 && (!test || test.stars >= 2),
    });
  }

  // "Current" = where to continue: the next open step in the first chapter that is started but
  // not finished; with nothing in progress, the first open step in path order.
  const started = units.find((u) => u.steps.some((s) => s.done || s.answered > 0) && u.steps.some((s) => !s.done));
  const next = (started?.steps ?? units.flatMap((u) => u.steps)).find((s) => !s.done && !s.locked);
  if (next) next.current = true;
  return units;
}

/** Up to TEST_SIZE questions for the chapter test, favouring ones not yet mastered. */
export function pickTestQuestions(nos: number[], states: Map<number, ProblemState> | undefined, random = Math.random): number[] {
  const weight = (n: number) => {
    const s = states?.get(n);
    return !s ? 2 : s.status === 'wrong' || s.status === 'reviewing' ? 3 : 1;
  };
  const pool = [...nos];
  const out: number[] = [];
  while (out.length < Math.min(TEST_SIZE, nos.length)) {
    const total = pool.reduce((t, n) => t + weight(n), 0);
    let r = random() * total;
    let i = 0;
    while (i < pool.length - 1 && (r -= weight(pool[i])) > 0) i++;
    out.push(pool[i]);
    pool.splice(i, 1);
  }
  return out;
}
