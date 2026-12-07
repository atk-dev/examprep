import type { ISODate, LessonResult, XpDay } from '../types';

/**
 * XP: a book question right on the first try 10, a redo or review right 5; quick exercises (cards, pairs, true/false,
 * fill, order) half that, so the real exam-style work is worth more. A finished step +5, all correct +5 more.
 */
export const XP = { first: 10, redo: 5, quick: 5, quickRedo: 2, step: 5, perfect: 5, learn: 10 } as const;
/** The daily goal also asks for this many book (exam-style) questions, not only quick drills. */
export const REAL_GOAL = 5;
export const DEFAULT_GOAL = 50;
export const GOALS = [30, 50, 100] as const;

/** Level n needs 100·n·(n−1)/2 XP: 0, 100, 300, 600, 1000, … */
export function levelOf(xp: number) {
  let level = 1;
  while (xp >= (100 * (level + 1) * level) / 2) level++;
  const start = (100 * level * (level - 1)) / 2;
  const end = (100 * (level + 1) * level) / 2;
  return { level, into: xp - start, need: end - start };
}

export const totalXp = (days: XpDay[]) => days.reduce((n, d) => n + d.xp, 0);
export const xpOn = (days: XpDay[], date: ISODate) => days.find((d) => d.date === date)?.xp ?? 0;

export interface BadgeCtx {
  xp: number;
  streak: number;
  results: LessonResult[];
  crowns: number;
  answered: number;
  bestSubjectShare: number; // 0..1 of a subject's book questions answered
  mockHitTarget: boolean;
}

export interface Badge {
  id: string;
  title: string;
  desc: string;
  icon: 'footprints' | 'flame' | 'star' | 'crown' | 'target' | 'zap' | 'book' | 'trophy';
  test: (c: BadgeCtx) => boolean;
}

export const BADGES: Badge[] = [
  { id: 'first-step', title: 'ก้าวแรก', desc: 'จบบทเรียนแรกบนเส้นทาง', icon: 'footprints', test: (c) => c.results.length >= 1 },
  { id: 'perfect', title: 'เป๊ะทุกข้อ', desc: 'ได้ถูกทุกข้อในบทเรียนหนึ่ง', icon: 'star', test: (c) => c.results.some((r) => r.total > 0 && r.correct === r.total) },
  { id: 'streak-3', title: 'ไฟติด 3 วัน', desc: 'เรียนต่อเนื่อง 3 วัน', icon: 'flame', test: (c) => c.streak >= 3 },
  { id: 'streak-7', title: 'ไฟลุก 7 วัน', desc: 'เรียนต่อเนื่อง 7 วัน', icon: 'flame', test: (c) => c.streak >= 7 },
  { id: 'streak-30', title: 'ไฟไม่ดับ 30 วัน', desc: 'เรียนต่อเนื่อง 30 วัน', icon: 'flame', test: (c) => c.streak >= 30 },
  { id: 'crown-1', title: 'มงกุฎแรก', desc: 'ผ่านครบทุกด่านของบทหนึ่ง', icon: 'crown', test: (c) => c.crowns >= 1 },
  { id: 'crown-10', title: 'นักสะสมมงกุฎ', desc: 'ได้มงกุฎ 10 บท', icon: 'crown', test: (c) => c.crowns >= 10 },
  { id: 'answered-100', title: 'ร้อยข้อ', desc: 'ทำโจทย์ครบ 100 ข้อ', icon: 'book', test: (c) => c.answered >= 100 },
  { id: 'answered-500', title: 'ห้าร้อยข้อ', desc: 'ทำโจทย์ครบ 500 ข้อ', icon: 'book', test: (c) => c.answered >= 500 },
  { id: 'xp-1000', title: 'พันแต้ม', desc: 'สะสม 1,000 XP', icon: 'zap', test: (c) => c.xp >= 1000 },
  { id: 'half-subject', title: 'ครึ่งทาง', desc: 'ทำโจทย์ได้ครึ่งหนึ่งของวิชาใดวิชาหนึ่ง', icon: 'trophy', test: (c) => c.bestSubjectShare >= 0.5 },
  { id: 'mock-target', title: 'ถึงเป้า', desc: 'สอบจำลองได้คะแนนถึงเป้าหมาย', icon: 'target', test: (c) => c.mockHitTarget },
];

export const earnedBadges = (c: BadgeCtx) => BADGES.filter((b) => b.test(c)).map((b) => b.id);
