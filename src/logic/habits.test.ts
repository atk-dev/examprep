import { describe, expect, it } from 'vitest';
import { applyAttempt, dailyReviewPicks, isCheckDue } from './review';
import { FREEZE_XP, streakInfo } from './stats';
import type { Attempt, ProblemState, XpDay } from '../types';

const right = (prev: ProblemState | undefined, date: string, no = 1, topicId = 1) => applyAttempt(prev, { topicId, problemNo: no, date, result: 'correct' });
const wrong = (prev: ProblemState | undefined, date: string, no = 1, topicId = 1) => applyAttempt(prev, { topicId, problemNo: no, date, result: 'wrong' });

describe('check-ins for questions answered right', () => {
  it('come back after 7 days, then 21, then retire', () => {
    let s = right(undefined, '2026-12-01');
    expect(isCheckDue(s, '2026-12-07')).toBe(false);
    expect(isCheckDue(s, '2026-12-08')).toBe(true);
    s = right(s, '2026-12-08');
    expect(s.status).toBe('done');
    expect(isCheckDue(s, '2026-12-28')).toBe(false);
    expect(isCheckDue(s, '2026-12-29')).toBe(true);
    s = right(s, '2026-12-29');
    expect(isCheckDue(s, '2027-03-01')).toBe(false);
  });

  it('a miss at a check-in goes back to the 1-3-7 review', () => {
    const s = wrong(right(undefined, '2026-12-01'), '2026-12-08');
    expect(s).toMatchObject({ status: 'wrong', nextReview: '2026-12-09' });
    expect(isCheckDue(s, '2026-12-20')).toBe(false);
  });

  it('daily review: due misses first, then the oldest check-ins, only playable, capped', () => {
    const states = [
      right(undefined, '2026-11-20', 1),
      right(undefined, '2026-11-25', 2),
      wrong(undefined, '2026-12-05', 3),
      wrong(undefined, '2026-12-05', 4, 9), // book-only: not playable
      right(undefined, '2026-12-06', 5), // not due yet
    ];
    const picks = dailyReviewPicks(states, (s) => s.topicId === 1, '2026-12-07');
    expect(picks.map((p) => p.problemNo)).toEqual([3, 1, 2]);
    expect(dailyReviewPicks(states, () => true, '2026-12-07', 2).map((p) => p.problemNo)).toEqual([3, 4]);
  });
});

const att = (date: string): Attempt => ({ topicId: 1, problemNo: 1, date, result: 'correct', createdAt: 0 } as Attempt);
const xp = (date: string, n: number): XpDay => ({ date, xp: n });

describe('streak freezes', () => {
  it('without freezes a missed day ends the streak', () => {
    const r = streakInfo([att('2026-12-01'), att('2026-12-02'), att('2026-12-04')], '2026-12-04');
    expect(r).toMatchObject({ days: 1, freezes: 0 });
  });

  it('a freeze earned with XP covers a missed day automatically', () => {
    const r = streakInfo([att('2026-12-01'), att('2026-12-02'), att('2026-12-04')], '2026-12-04', [xp('2026-12-01', FREEZE_XP), xp('2026-12-02', 20), xp('2026-12-04', 20)]);
    expect(r).toMatchObject({ days: 3, freezes: 0, frozen: ['2026-12-03'] });
  });

  it('holds at most 2, and a 3-day gap still breaks', () => {
    const days = [xp('2026-12-01', 1000)];
    expect(streakInfo([att('2026-12-01')], '2026-12-01', days).freezes).toBe(2);
    const r = streakInfo([att('2026-12-01'), att('2026-12-05')], '2026-12-05', [...days, xp('2026-12-05', 10)]);
    expect(r.days).toBe(1);
  });

  it('today not done yet does not break or use a freeze', () => {
    const r = streakInfo([att('2026-12-01'), att('2026-12-02')], '2026-12-03', [xp('2026-12-01', 250)]);
    expect(r).toMatchObject({ days: 2, freezes: 1 });
  });

  it('learning-card XP alone counts as a day of practice', () => {
    expect(streakInfo([att('2026-12-01')], '2026-12-02', [xp('2026-12-02', 10)]).days).toBe(2);
  });
});
