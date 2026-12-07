import { useEffect, useState } from 'react';
import { Award, BookOpen, Crown, Flame, Footprints, Star, Target, Trophy, Zap } from 'lucide-react';
import { db } from '../db/db';
import { unlockBadges } from '../db/actions';
import type { AppData } from '../hooks/useAppData';
import type { Game } from '../hooks/useGame';
import { BADGES, earnedBadges, type Badge } from '../logic/game';
import { mockTotal } from '../plan/progress';
import { sounds } from '../native/sound';

export const BADGE_ICON = { footprints: Footprints, flame: Flame, star: Star, crown: Crown, target: Target, zap: Zap, book: BookOpen, trophy: Trophy } as const;

export function badgeCtx(data: AppData, game: Game) {
  const target = data.settings?.profile?.targetScore ?? null;
  return {
    xp: game.xp,
    streak: game.streak,
    results: data.lessonResults,
    crowns: game.crowns,
    answered: data.states.length,
    bestSubjectShare: Math.max(0, ...data.progress.map((p) => (p.total ? p.done / p.total : 0))),
    mockHitTarget: !!target && data.mockExams.some((m) => (mockTotal(m) ?? 0) >= target),
  };
}

/** Unlocks badges as they are earned (from any screen) and shows a short celebration. */
export default function BadgeWatcher({ data, game }: { data: AppData; game: Game }) {
  const [shown, setShown] = useState<Badge | null>(null);
  const earned = earnedBadges(badgeCtx(data, game)).join(',');
  useEffect(() => {
    if (!earned) return;
    unlockBadges(db, earned.split(',')).then((fresh) => {
      const b = BADGES.find((x) => x.id === fresh[0]);
      if (b) {
        setShown(b);
        sounds.levelUp();
        setTimeout(() => setShown(null), 3500);
      }
    });
  }, [earned]);
  if (!shown) return null;
  const Icon = BADGE_ICON[shown.icon];
  return (
    <div role="status" className="animate-pop fixed inset-x-4 top-[max(1rem,env(safe-area-inset-top))] z-50 mx-auto flex max-w-sm items-center gap-3 rounded-2xl bg-fg p-3 text-white shadow-lg">
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-amber-400 text-fg"><Icon size={26} aria-hidden /></span>
      <span>
        <span className="flex items-center gap-1 text-xs font-bold text-amber-300"><Award size={14} aria-hidden /> ได้เหรียญใหม่!</span>
        <span className="block font-display text-lg font-bold">{shown.title}</span>
        <span className="block text-sm text-white/80">{shown.desc}</span>
      </span>
    </div>
  );
}
