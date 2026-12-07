import { useMemo } from 'react';
import type { AppData } from './useAppData';
import { buildPath, type PathUnit } from '../logic/path';
import { DEFAULT_GOAL, REAL_GOAL, levelOf, totalXp, xpOn } from '../logic/game';
import { isQuick } from '../components/QuickExercise';
import { streakInfo } from '../logic/stats';
import { todayISO } from '../logic/dates';

/** Game state derived from the app data: XP, level, daily goal, streak and each subject's path. */
export function useGame(data: AppData) {
  return useMemo(() => {
    const today = todayISO();
    const results = new Map(data.lessonResults.map((r) => [r.key, r]));
    const paths = new Map<number, PathUnit[]>();
    for (const s of data.subjects) {
      paths.set(
        s.id!,
        buildPath({
          topics: data.topics.filter((t) => t.subjectId === s.id),
          questionsByTopic: data.questionsByTopic,
          statesByTopic: data.statesByTopic,
          lessons: data.lessons,
          results,
        }),
      );
    }
    const xp = totalXp(data.xpDays);
    const goal = data.settings?.dailyGoalXp ?? DEFAULT_GOAL;
    const todayXp = xpOn(data.xpDays, today);
    // Book/exam-style questions answered today (marks from the book count too); quick drills don't.
    const todayReal = data.attempts.filter((a) => a.date === today && !isQuick(data.questionsByTopic.get(a.topicId)?.get(a.problemNo))).length;
    const streakNow = streakInfo(data.attempts, today, data.xpDays);
    return {
      today,
      xp,
      todayXp,
      goal,
      todayReal,
      realGoal: REAL_GOAL,
      goalMet: todayXp >= goal && todayReal >= REAL_GOAL,
      level: levelOf(xp),
      streak: streakNow.days,
      freezes: streakNow.freezes,
      nextFreezeIn: streakNow.nextFreezeIn,
      paths,
      results,
      crowns: [...paths.values()].flat().filter((u) => u.crown).length,
    };
  }, [data]);
}

export type Game = ReturnType<typeof useGame>;
