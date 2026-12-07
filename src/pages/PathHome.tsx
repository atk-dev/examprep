import { useEffect, useMemo, useRef, useState } from 'react';
import Mascot from '../components/Mascot';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowDownUp, BookOpen, RotateCcw, Snowflake, CalendarDays, Check, ChevronRight, Crown, Dumbbell, Flame, Layers, Library, Lock, Puzzle, Sprout, Star, ToggleRight, Trophy, TextCursorInput, X, Zap } from 'lucide-react';
import type { AppData } from '../hooks/useAppData';
import { useGame } from '../hooks/useGame';
import { STYLE_TITLE, type PathStep, type PathUnit, type StepStyle } from '../logic/path';
import { ICON, ProgressBar, Ring } from '../components/ui';
import { sounds } from '../native/sound';
import { dailyReviewPicks, dueReviews } from '../logic/review';

const KIND_ICON = { learn: BookOpen, basic: Sprout, practice: Dumbbell, test: Trophy, book: Library } as const;
const KIND_LABEL = { learn: 'สรุป', basic: 'พื้นฐาน', practice: 'ฝึก', test: 'ด่านท้ายบท', book: 'จากหนังสือ' } as const;
const STYLE_ICON: Record<StepStyle, typeof Sprout> = { flash: Layers, match: Puzzle, tf: ToggleRight, fill: TextCursorInput, order: ArrowDownUp, mixed: Sprout };
const stepIcon = (s: PathStep) => (s.style ? STYLE_ICON[s.style] : KIND_ICON[s.kind]);
const stepLabel = (s: PathStep) => (s.style && s.style !== 'mixed' ? STYLE_TITLE[s.style] : KIND_LABEL[s.kind]);
const stepSize = (s: PathStep) =>
  s.kind === 'learn' ? `${s.size} การ์ด` : s.kind === 'test' ? `${s.size} ข้อ คละทั้งบท` : s.style === 'flash' ? `${s.size} บัตรคำ` : s.style === 'match' ? `จับคู่ ${s.size} ชุด` : `${s.size} ข้อ`;
// Zig-zag like a trail: horizontal offset (px) for each node in a unit.
const OFFSETS = [0, 44, 72, 44, 0, -44, -72, -44];

function readSubject(): number | null {
  try {
    return Number(localStorage.getItem('examprep.pathSubject')) || null;
  } catch {
    return null;
  }
}

function Stars({ n, size = 14 }: { n: number; size?: number }) {
  return (
    <span className="flex gap-0.5" role="img" aria-label={`${n} ดาว`}>
      {[1, 2, 3].map((i) => (
        <Star key={i} size={size} aria-hidden className={i <= n ? 'fill-amber-400 text-amber-500' : 'text-border'} strokeWidth={2.5} />
      ))}
    </span>
  );
}

export default function PathHome({ data }: { data: AppData }) {
  const game = useGame(data);
  const navigate = useNavigate();
  const playable = (st: { topicId: number; problemNo: number }) => !!data.questionsByTopic.get(st.topicId)?.has(st.problemNo);
  const review = dailyReviewPicks(data.states, playable, game.today);
  const bookDue = dueReviews(data.states, game.today).filter((st) => !playable(st)).length;
  const subjects = data.subjects.filter((s) => (game.paths.get(s.id!) ?? []).length);
  const [subjectId, setSubjectId] = useState<number | null>(() => readSubject());
  const subject = subjects.find((s) => s.id === subjectId) ?? subjects[0];
  const units = subject ? game.paths.get(subject.id!) ?? [] : [];
  const [open, setOpen] = useState<PathStep | null>(null);
  const currentRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    try {
      if (subject) localStorage.setItem('examprep.pathSubject', String(subject.id));
    } catch {
      /* private mode */
    }
    // With a review waiting, stay at the top so its card is the first thing seen.
    if (!review.length) currentRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [subject?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const share = (id: number) => {
    const all = (game.paths.get(id) ?? []).flatMap((u) => u.steps);
    return all.length ? all.filter((s) => s.done).length / all.length : 0;
  };
  const todayTask = useMemo(() => data.tasks.filter((t) => t.date === game.today && t.type !== 'exam'), [data.tasks, game.today]);

  function start(step: PathStep) {
    sounds.tap();
    if (step.kind === 'book') navigate(`/log?topic=${step.topicId}&from=1&to=${step.size}`);
    else navigate(`/lesson/${encodeURIComponent(step.chapterKey)}/${encodeURIComponent(step.id)}`);
  }

  if (!subject) {
    return (
      <section className="card flex flex-col items-center space-y-2 text-center">
        <Mascot mood="think" size={110} />
        <h1 className="text-xl font-bold">ยังไม่มีบทเรียน</h1>
        <p className="text-sm text-muted-fg">ใช้แผนของครูหรือเพิ่มหัวข้อในหน้าตั้งค่า แล้วนำเข้าคลังข้อสอบ</p>
        <Link to="/settings" className="btn-primary">ไปที่ตั้งค่า</Link>
      </section>
    );
  }

  return (
    <>
      {/* Header: streak, daily goal, XP level */}
      <div className="sticky top-[max(0px,env(safe-area-inset-top))] z-10 -mx-4 space-y-2 bg-bg/95 px-4 pt-1 pb-2 backdrop-blur">
        <div className="flex items-center justify-between gap-2">
          <Link to="/progress?tab=stats" className="inline-flex min-h-11 items-center gap-1 font-display text-lg font-bold text-accent"
            aria-label={`เรียนต่อเนื่อง ${game.streak} วัน · ตัวกันไฟดับ ${game.freezes} อัน (ได้ 1 อันทุก 200 XP เก็บได้ 2 อัน ใช้อัตโนมัติเมื่อพลาดวัน)`}>
            <Flame size={ICON.lg} className={game.streak ? 'fill-orange-400 text-accent' : 'text-muted-fg'} aria-hidden /> {game.streak}
            {game.freezes > 0 && <span className="inline-flex items-center text-sm text-sky-700" aria-hidden><Snowflake size={ICON.sm} />{game.freezes}</span>}
          </Link>
          <span className="inline-flex items-center gap-1 font-display text-lg font-bold text-primary" aria-label={`ระดับ ${game.level.level}`}>
            <Zap size={ICON.lg} className="fill-amber-300 text-amber-500" aria-hidden /> Lv.{game.level.level}
          </span>
          <span className="inline-flex items-center gap-1 font-display text-lg font-bold" aria-label={`มงกุฎ ${game.crowns}`}>
            <Crown size={ICON.lg} className="fill-amber-300 text-amber-500" aria-hidden /> {game.crowns}
          </span>
          <Link to="/progress?tab=stats" className="inline-flex min-h-11 items-center" aria-label={`วันนี้ ${game.todayXp} จาก ${game.goal} XP · โจทย์จริง ${game.todayReal} จาก ${game.realGoal} ข้อ`}>
            <Ring value={Math.min(1, game.todayXp / game.goal)} size={44}>
              <span className="text-xs font-bold">{game.goalMet ? '✓' : game.todayXp}</span>
            </Ring>
          </Link>
        </div>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="tablist" aria-label="เลือกวิชา">
          {subjects.map((s) => (
            <button
              key={s.id}
              role="tab"
              aria-selected={s.id === subject.id}
              onClick={() => { sounds.tap(); setSubjectId(s.id!); }}
              className="chip"
            >
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} aria-hidden />
              {s.name}
              <span className="text-xs opacity-80">{Math.round(share(s.id!) * 100)}%</span>
            </button>
          ))}
        </div>
      </div>

      {review.length > 0 && (
        <Link to="/daily-review" className="card flex items-center gap-3 border-sky-300 bg-sky-50 py-3" onClick={() => sounds.tap()}>
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-sky-500 text-white shadow-[0_4px_0_0_#0369a1]" aria-hidden><RotateCcw size={ICON.lg} strokeWidth={2.5} /></span>
          <span className="min-w-0 flex-1">
            <span className="block font-display text-lg font-bold text-sky-900">ทบทวนวันนี้</span>
            <span className="block text-sm text-sky-900">{review.length} ข้อ · ทวนก่อนลืม</span>
          </span>
          <ChevronRight size={ICON.md} className="text-sky-900" aria-hidden />
        </Link>
      )}
      {bookDue > 0 && (
        <Link to="/review" className="flex min-h-11 items-center gap-2 px-1 text-sm font-semibold text-primary">
          <RotateCcw size={ICON.sm} aria-hidden /> ทวนจากหนังสืออีก {bookDue} ข้อ <ChevronRight size={ICON.sm} aria-hidden />
        </Link>
      )}

      {!game.goalMet && (
        <section className="card flex items-center gap-3 py-3">
          <Zap size={ICON.lg} className="shrink-0 fill-amber-300 text-amber-500" aria-hidden />
          <div className="min-w-0 flex-1 space-y-1.5">
            <p className="text-sm font-semibold">เป้าหมายวันนี้ {Math.min(game.todayXp, game.goal)}/{game.goal} XP</p>
            <ProgressBar value={game.todayXp / game.goal} color="#f59e0b" />
            <p className="text-sm font-semibold">โจทย์จริง (ฝึก/ด่าน/จากหนังสือ) {Math.min(game.todayReal, game.realGoal)}/{game.realGoal} ข้อ</p>
            <ProgressBar value={game.todayReal / game.realGoal} color="#6366f1" />
          </div>
        </section>
      )}

      {todayTask.length > 0 && (
        <Link to="/today" className="card flex items-center gap-3 bg-primary/10 py-3">
          <CalendarDays size={ICON.lg} className="shrink-0 text-primary" aria-hidden />
          <span className="min-w-0 flex-1 text-sm"><b>ตามปฏิทินครูวันนี้:</b> {todayTask.map((t) => t.title).join(' · ')}</span>
          <ChevronRight size={ICON.md} aria-hidden />
        </Link>
      )}

      <div className="space-y-8 pb-6">
        {units.map((u) => (
          <Unit key={u.chapterKey} unit={u} color={subject.color} onPick={(s) => { sounds.tap(); setOpen(s); }} currentRef={currentRef} />
        ))}
      </div>

      {open && (
        <div className="fixed inset-0 z-40 flex items-end bg-fg/40" role="dialog" aria-modal="true" aria-labelledby="step-title" onClick={() => setOpen(null)}>
          <div className="animate-slide-up mx-auto w-full max-w-2xl rounded-t-[1.75rem] bg-card p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-sm font-semibold" style={{ color: subject.color }}>{stepLabel(open)}</p>
                <h2 id="step-title" className="text-xl font-bold">{open.title}</h2>
                <p className="text-sm text-muted-fg">
                  {stepSize(open)}
                  {open.answered > 0 && !open.done ? ` · ทำแล้ว ${open.answered}` : ''}
                </p>
              </div>
              <button className="btn-ghost h-11 w-11 p-0" onClick={() => setOpen(null)} aria-label="ปิด"><X size={ICON.md} aria-hidden /></button>
            </div>
            {open.done && <div className="mt-2"><Stars n={open.stars} size={22} /></div>}
            {open.locked ? (
              <p className="mt-4 flex items-center gap-2 rounded-2xl bg-muted p-3 text-sm"><Lock size={ICON.sm} aria-hidden /> ผ่านด่านก่อนหน้าในบทนี้ก่อนนะ</p>
            ) : (
              <button className="btn-cta mt-4 w-full py-3 text-lg" onClick={() => start(open)} autoFocus>
                {open.done ? 'ฝึกอีกครั้ง' : open.answered ? 'ทำต่อ' : 'เริ่มเลย'}
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}

function Unit({ unit, color, onPick, currentRef }: { unit: PathUnit; color: string; onPick: (s: PathStep) => void; currentRef: React.RefObject<HTMLButtonElement> }) {
  return (
    <section aria-label={unit.title}>
      <header className="mb-5 flex items-center gap-3 rounded-[1.5rem] p-4 text-white shadow-[0_5px_0_0_rgb(0_0_0/0.18)]" style={{ background: color }}>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg leading-snug font-bold">{unit.title}</h2>
          <p className="text-sm text-white/90">ผ่าน {unit.doneSteps}/{unit.steps.length} ด่าน</p>
        </div>
        {unit.crown && <Crown size={32} className="shrink-0 fill-amber-300 text-amber-200" aria-label="ได้มงกุฎ" />}
      </header>
      <ol className="flex flex-col items-center gap-5">
        {unit.steps.map((s, i) => {
          const Icon = s.locked ? Lock : s.done && s.kind !== 'test' ? Check : stepIcon(s);
          const big = s.kind === 'test';
          return (
            <li key={s.id} className={`relative flex flex-col items-center ${s.current ? 'mt-8' : ''}`} style={{ transform: `translateX(${OFFSETS[i % OFFSETS.length]}px)` }}>
              {s.current && (
                <span className="animate-float absolute -top-9 z-[1] rounded-xl border-2 border-border bg-card px-3 py-1 text-sm font-bold whitespace-nowrap shadow-sm" style={{ color }} aria-hidden>
                  เริ่มตรงนี้
                </span>
              )}
              <button
                ref={s.current ? currentRef : undefined}
                onClick={() => onPick(s)}
                aria-label={`${stepLabel(s)}: ${s.title}${s.done ? `, ผ่านแล้ว ${s.stars} ดาว` : s.locked ? ', ยังล็อก' : s.current ? ', ด่านถัดไป' : ''}`}
                className={`grid place-items-center rounded-full border-4 transition-transform duration-150 active:translate-y-1 ${big ? 'h-20 w-20' : 'h-[4.25rem] w-[4.25rem]'} ${s.current ? 'animate-pulse-ring' : ''}`}
                style={
                  s.locked
                    ? { background: 'var(--color-muted)', borderColor: 'var(--color-border)', color: 'var(--color-muted-fg)', boxShadow: '0 5px 0 0 var(--color-border)' }
                    : s.done
                      ? { background: color, borderColor: 'white', color: 'white', boxShadow: '0 5px 0 0 rgb(0 0 0 / 0.25)' }
                      : { background: 'white', borderColor: color, color, boxShadow: `0 5px 0 0 ${color}` }
                }
              >
                <Icon size={big ? 34 : 28} strokeWidth={2.5} aria-hidden />
              </button>
              <span className="mt-1.5 min-h-4 text-xs font-semibold text-muted-fg">
                {s.done ? <Stars n={s.stars} /> : stepLabel(s)}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
