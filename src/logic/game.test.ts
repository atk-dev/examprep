import { describe, expect, it } from 'vitest';
import { BADGES, earnedBadges, levelOf, totalXp, xpOn } from './game';
import { buildPath, pickTestQuestions, starsFor } from './path';
import { rebuildStates } from './review';
import type { Attempt, LessonCards, ProblemState, Question, Topic } from '../types';

const topic = (over: Partial<Topic>): Topic => ({ id: 1, subjectId: 1, key: 'ch1', kind: 'chapter', name: 'บทที่ 1', order: 0, problemCount: 12, summaryRead: false, ...over });
const qmap = (setKey: string, n: number) => new Map(Array.from({ length: n }, (_, i) => [i + 1, { key: `${setKey}:${i + 1}`, setKey, no: i + 1, type: 'choice', text: '', answer: 1 } as Question]));
const statesOf = (attempts: Partial<Attempt>[]) => {
  const map = new Map<number, Map<number, ProblemState>>();
  for (const s of rebuildStates(attempts.map((a, i) => ({ date: '2026-12-01', isReview: false, createdAt: i, result: 'correct', ...a }) as Attempt)).values()) {
    if (!map.has(s.topicId)) map.set(s.topicId, new Map());
    map.get(s.topicId)!.set(s.problemNo, s);
  }
  return map;
};

describe('levels, xp, stars', () => {
  it('levels grow', () => {
    expect(levelOf(0)).toEqual({ level: 1, into: 0, need: 100 });
    expect(levelOf(150)).toEqual({ level: 2, into: 50, need: 200 });
    expect(levelOf(300).level).toBe(3);
  });
  it('xp totals and stars', () => {
    expect(totalXp([{ date: 'a', xp: 10 }, { date: 'b', xp: 25 }])).toBe(35);
    expect(xpOn([{ date: '2026-12-07', xp: 40 }], '2026-12-07')).toBe(40);
    expect([starsFor(5, 5), starsFor(4, 5), starsFor(3, 5), starsFor(1, 5)]).toEqual([3, 2, 1, 1]);
  });
});

describe('learning path', () => {
  const ch1 = topic({});
  const basic = topic({ id: 2, key: 'ch1-basic', kind: 'extra', chapterKey: 'ch1', level: 'basic', name: 'พื้นฐาน', order: 5, problemCount: 6 });
  const pre = topic({ id: 3, key: 'pre-1', kind: 'pretest', name: 'Pretest ชุดที่ 1', order: 9, problemCount: 50 });
  const questions = new Map([[1, qmap('ch1', 12)], [2, qmap('ch1-basic', 6)]]);
  const lessons: LessonCards[] = [{ id: 'sum1', chapter: 'ch1', subject: 'math', title: 'สรุปบทที่ 1', cards: [{ text: 'a' }, { text: 'b' }] }];

  it('orders steps easy to hard and makes book-only sets one step', () => {
    const units = buildPath({ topics: [ch1, basic, pre], questionsByTopic: questions, statesByTopic: new Map(), lessons, results: new Map() });
    expect(units.map((u) => u.chapterKey)).toEqual(['ch1', 'pre-1']);
    expect(units[0].steps.map((s) => s.kind)).toEqual(['learn', 'basic', 'basic', 'practice', 'practice', 'practice', 'test']);
    expect(units[0].steps.map((s) => s.size)).toEqual([2, 5, 1, 5, 5, 2, 10]);
    expect(units[0].steps[3].title).toBe('ฝึก ข้อ 1–5');
    expect(units[1].steps).toMatchObject([{ kind: 'book', size: 50 }]);
    // first step open and current, the rest of the chapter locked; other chapters open
    expect(units[0].steps.map((s) => s.locked)).toEqual([false, true, true, true, true, true, true]);
    expect(units[0].steps[0].current).toBe(true);
    expect(units[1].steps[0].locked).toBe(false);
  });

  it('counts past practice and unlocks in order', () => {
    const states = statesOf([1, 2, 3, 4, 5].map((n) => ({ topicId: 1, problemNo: n, result: n === 5 ? 'wrong' : 'correct' })));
    const units = buildPath({ topics: [ch1], questionsByTopic: questions, statesByTopic: states, lessons: [], results: new Map() });
    const [p0, p1] = units[0].steps;
    expect(p0).toMatchObject({ done: true, answered: 5, stars: 2, locked: false });
    expect(p1).toMatchObject({ done: false, locked: false, current: true });
    expect(units[0].steps.at(-1)).toMatchObject({ kind: 'test', locked: true });
  });

  it('"start here" follows the chapter in progress', () => {
    const ch2 = topic({ id: 9, key: 'ch2', name: 'บทที่ 2', order: 1, problemCount: 10 });
    const qs = new Map([[1, qmap('ch1', 12)], [9, qmap('ch2', 10)]]);
    const states = statesOf([1, 2, 3, 4, 5].map((n) => ({ topicId: 9, problemNo: n })));
    const units = buildPath({ topics: [ch1, ch2], questionsByTopic: qs, statesByTopic: states, lessons: [], results: new Map() });
    expect(units[0].steps.some((s) => s.current)).toBe(false);
    expect(units[1].steps.find((s) => s.current)!.id).toBe('p-1');
  });

  it('crown needs every step and a 2-star chapter test', () => {
    const states = statesOf(Array.from({ length: 12 }, (_, i) => ({ topicId: 1, problemNo: i + 1 })));
    const results = new Map([['ch1:test', { key: 'ch1:test', stars: 2, correct: 8, total: 10, xp: 50, completedAt: 1 }]]);
    const units = buildPath({ topics: [ch1], questionsByTopic: questions, statesByTopic: states, lessons: [], results });
    expect(units[0]).toMatchObject({ crown: true, doneSteps: 4 });
    const low = buildPath({ topics: [ch1], questionsByTopic: questions, statesByTopic: states, lessons: [], results: new Map([['ch1:test', { ...results.get('ch1:test')!, stars: 1 }]]) });
    expect(low[0].crown).toBe(false);
  });

  it('chapter test picks up to 10 distinct questions, weighted to unmastered ones', () => {
    let seed = 1;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const nos = Array.from({ length: 15 }, (_, i) => i + 1);
    const picked = pickTestQuestions(nos, undefined, rnd);
    expect(new Set(picked).size).toBe(10);
    expect(pickTestQuestions([1, 2, 3], undefined, rnd).sort()).toEqual([1, 2, 3]);
  });
});

describe('badges', () => {
  const base = { xp: 0, streak: 0, results: [], crowns: 0, answered: 0, bestSubjectShare: 0, mockHitTarget: false };
  it('none at start, several later', () => {
    expect(earnedBadges(base)).toEqual([]);
    const got = earnedBadges({ ...base, xp: 1200, streak: 7, crowns: 1, answered: 120, results: [{ key: 'a', stars: 3, correct: 5, total: 5, xp: 60, completedAt: 1 }] });
    expect(got).toEqual(['first-step', 'perfect', 'streak-3', 'streak-7', 'crown-1', 'answered-100', 'xp-1000']);
  });
  it('ids are unique', () => {
    expect(new Set(BADGES.map((b) => b.id)).size).toBe(BADGES.length);
  });
});
