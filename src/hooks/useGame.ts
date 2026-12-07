import { useMemo } from 'react';
import type { AppData } from './useAppData';
import { buildPath, type PathUnit } from '../logic/path';
import { DEFAULT_GOAL, levelOf, totalXp, xpOn } from '../logic/game';
import { streak } from '../logic/stats';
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
    return {
      today,
      xp,
      todayXp: xpOn(data.xpDays, today),
      goal,
      level: levelOf(xp),
      streak: streak(data.attempts, today),
      paths,
      results,
      crowns: [...paths.values()].flat().filter((u) => u.crown).length,
    };
  }, [data]);
}

export type Game = ReturnType<typeof useGame>;
