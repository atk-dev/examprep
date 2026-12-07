import type { Attempt, ISODate, MistakeReason, ProblemState, Subject, Topic, XpDay } from '../types';
import { addDaysISO } from './dates';

export interface TopicProgress {
  topic: Topic;
  done: number; // problems attempted at least once
  firstCorrect: number;
  accuracy: number | null; // first-try accuracy 0..1
  open: number; // wrong or still reviewing
  level: 'none' | 'weak' | 'ok' | 'strong';
}

export interface SubjectProgress {
  subject: Subject;
  total: number;
  done: number;
  firstCorrect: number;
  accuracy: number | null;
  open: number;
  topics: TopicProgress[];
  lastDate: ISODate | null;
}

export function levelFor(done: number, total: number, accuracy: number | null): TopicProgress['level'] {
  if (done === 0 || accuracy === null) return 'none';
  if (accuracy < 0.6) return 'weak';
  if (accuracy < 0.8 || done < total) return 'ok';
  return 'strong';
}

export function subjectProgress(subjects: Subject[], topics: Topic[], states: ProblemState[]): SubjectProgress[] {
  const byTopic = new Map<number, ProblemState[]>();
  for (const s of states) {
    const list = byTopic.get(s.topicId) ?? [];
    list.push(s);
    byTopic.set(s.topicId, list);
  }
  return [...subjects]
    .sort((a, b) => a.order - b.order)
    .map((subject) => {
      const tps = topics
        .filter((t) => t.subjectId === subject.id)
        .sort((a, b) => a.order - b.order)
        .map((topic): TopicProgress => {
          const list = (byTopic.get(topic.id!) ?? []).filter((s) => s.problemNo <= topic.problemCount);
          const done = list.length;
          const firstCorrect = list.filter((s) => s.firstResult === 'correct').length;
          const accuracy = done ? firstCorrect / done : null;
          const open = list.filter((s) => s.status === 'wrong' || s.status === 'reviewing').length;
          return { topic, done, firstCorrect, accuracy, open, level: levelFor(done, topic.problemCount, accuracy) };
        });
      const total = tps.reduce((n, t) => n + t.topic.problemCount, 0);
      const done = tps.reduce((n, t) => n + t.done, 0);
      const firstCorrect = tps.reduce((n, t) => n + t.firstCorrect, 0);
      const topicIds = new Set(tps.map((t) => t.topic.id));
      const lastDate = states
        .filter((s) => topicIds.has(s.topicId))
        .reduce<ISODate | null>((m, s) => (m === null || s.lastDate > m ? s.lastDate : m), null);
      return {
        subject,
        total,
        done,
        firstCorrect,
        accuracy: done ? firstCorrect / done : null,
        open: tps.reduce((n, t) => n + t.open, 0),
        topics: tps,
        lastDate,
      };
    });
}

/** Consecutive days of practice ending today (or yesterday if nothing yet today), bridged by streak freezes. */
export function streak(attempts: Attempt[], today: ISODate, xpDays: XpDay[] = []): number {
  return streakInfo(attempts, today, xpDays).days;
}

/** One streak freeze per this much XP, holding at most FREEZE_MAX; a missed day uses one up automatically. */
export const FREEZE_XP = 200;
export const FREEZE_MAX = 2;

export function streakInfo(attempts: Attempt[], today: ISODate, xpDays: XpDay[] = []) {
  const active = new Set(attempts.map((a) => a.date));
  for (const d of xpDays) if (d.xp > 0) active.add(d.date);
  const xpBy = new Map(xpDays.map((d) => [d.date, d.xp]));
  const first = [...active, ...xpDays.map((d) => d.date)].filter((d) => d <= today).sort()[0];
  let days = 0;
  let freezes = 0;
  let total = 0;
  const frozen: ISODate[] = [];
  if (first) {
    for (let d = first; d <= today; d = addDaysISO(d, 1)) {
      if (active.has(d)) days++;
      else if (d === today) {
        // today isn't over yet
      } else if (days > 0 && freezes > 0) {
        freezes--;
        frozen.push(d);
      } else {
        days = 0;
        frozen.length = 0;
      }
      const before = total;
      total += xpBy.get(d) ?? 0;
      const earned = Math.floor(total / FREEZE_XP) - Math.floor(before / FREEZE_XP);
      freezes = Math.min(FREEZE_MAX, freezes + earned);
    }
  }
  return { days, freezes, frozen, nextFreezeIn: FREEZE_XP - (total % FREEZE_XP) };
}

export function mistakeBreakdown(attempts: Attempt[]): Record<MistakeReason, number> {
  const out: Record<MistakeReason, number> = { concept: 0, careless: 0, time: 0, misread: 0 };
  for (const a of attempts) if (a.result === 'wrong' && a.reason) out[a.reason]++;
  return out;
}

export const MISTAKE_LABELS: Record<MistakeReason, string> = {
  concept: 'ไม่เข้าใจเนื้อหา',
  careless: 'สะเพร่า',
  time: 'ไม่ทันเวลา',
  misread: 'อ่านโจทย์ผิด',
};
