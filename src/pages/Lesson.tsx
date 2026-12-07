import { useEffect, useMemo, useRef, useState } from 'react';
import Mascot from '../components/Mascot';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, BookOpen, Check, CircleHelp, Clock, Flame, Lightbulb, Star, Target, X, Zap } from 'lucide-react';
import { db } from '../db/db';
import { addXp, saveLessonResult, saveMarks, setAskTeacher } from '../db/actions';
import type { AppData } from '../hooks/useAppData';
import { useGame } from '../hooks/useGame';
import { todayISO } from '../logic/dates';
import { XP, levelOf } from '../logic/game';
import { formatClock } from '../logic/mock';
import { pickTestQuestions, starsFor, type PathStep } from '../logic/path';
import { dailyReviewPicks } from '../logic/review';
import { MISTAKE_LABELS } from '../logic/stats';
import { choiceImage, choiceText } from '../plan/bankSchema';
import type { LessonCards, MistakeReason, Subject } from '../types';
import { choiceAnswers, isCorrect } from '../components/Quiz';
import RichText from '../components/RichText';
import FigureImage from '../components/FigureImage';
import AudioClip from '../components/AudioClip';
import QuickExercise, { Flash, FlashGrade, QUICK_HINT, isQuick, norm, quickAnswerText } from '../components/QuickExercise';
import Confetti from '../components/Confetti';
import { ICON, ProgressBar } from '../components/ui';
import { buzz, setSoundEnabled, sounds } from '../native/sound';

/** Full-screen lesson for one step of the learning path. */
export default function Lesson({ data }: { data: AppData }) {
  const { chapterKey = '', stepId = '' } = useParams();
  const game = useGame(data);
  setSoundEnabled(data.settings?.sound !== false);
  const found = useMemo(() => {
    for (const [sid, units] of game.paths) {
      const unit = units.find((u) => u.chapterKey === chapterKey);
      const step = unit?.steps.find((s) => s.id === stepId);
      if (step) return { step, unit: unit!, subject: data.subjects.find((x) => x.id === sid)! };
    }
    return null;
    // Freeze the step when the lesson opens; answering changes the path underneath.
  }, [chapterKey, stepId]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!found || found.step.kind === 'book') return <Navigate to="/" replace />;
  if (found.step.kind === 'learn') {
    const lesson = data.lessons.find((l) => l.id === found.step.lessonId);
    return lesson ? <LearnCards key={found.step.key} lesson={lesson} step={found.step} subject={found.subject} data={data} /> : <Navigate to="/" replace />;
  }
  return <QuestionLesson key={found.step.key} step={found.step} subject={found.subject} data={data} />;
}

/** Redo one question from the review list / notebook in the lesson player (quick types live here, not in บันทึกผล). */
export function Redo({ data }: { data: AppData }) {
  const { topicId = '', no = '' } = useParams();
  const topic = data.topics.find((t) => t.id === Number(topicId));
  const subject = topic && data.subjects.find((x) => x.id === topic.subjectId);
  if (!topic || !subject || !data.questionsByTopic.get(topic.id!)?.has(Number(no))) return <Navigate to="/review" replace />;
  const step: PathStep = {
    id: `redo-${no}`, key: `redo:${topic.id}:${no}`, kind: 'practice', title: topic.name, chapterKey: topic.chapterKey ?? topic.key ?? '',
    topicId: topic.id!, nos: [Number(no)], size: 1, answered: 0, done: false, stars: 0, locked: false, current: false,
  };
  return <QuestionLesson key={step.key} step={step} subject={subject} data={data} mode="redo" />;
}

/** Today's review: due misses and check-ins across all chapters, played like a path step. */
export function DailyReview({ data }: { data: AppData }) {
  const [picks] = useState(() => {
    const today = todayISO();
    return dailyReviewPicks(data.states, (st) => !!data.questionsByTopic.get(st.topicId)?.has(st.problemNo), today);
  });
  const first = picks[0] && data.topics.find((t) => t.id === picks[0].topicId);
  const subject = first && data.subjects.find((x) => x.id === first.subjectId);
  if (!picks.length || !subject) return <Navigate to="/" replace />;
  const step: PathStep = {
    id: 'daily', key: `review:${todayISO()}`, kind: 'practice', title: 'ทบทวนวันนี้', chapterKey: '',
    size: picks.length, answered: 0, done: false, stars: 0, locked: false, current: false,
  };
  return <QuestionLesson step={step} subject={subject} data={data} mode="daily" items={picks.map((p) => ({ topicId: p.topicId, no: p.problemNo }))} />;
}

function useLeave(review = false) {
  const navigate = useNavigate();
  return () => {
    if (review) navigate(-1);
    else if (confirm('ออกจากบทเรียนนี้? ข้อที่ตอบไปแล้วถูกบันทึกไว้')) navigate('/');
  };
}

function TopBar({ value, onClose, combo }: { value: number; onClose: () => void; combo?: number }) {
  return (
    <div className="sticky top-0 z-10 flex items-center gap-3 bg-bg/95 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 backdrop-blur">
      <button className="btn-ghost h-11 w-11 shrink-0 p-0" onClick={onClose} aria-label="ออกจากบทเรียน"><X size={ICON.md} aria-hidden /></button>
      <div className="flex-1" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)} aria-label="ความคืบหน้าบทเรียน">
        <ProgressBar value={value} color="#22c55e" className="h-4" />
      </div>
      {combo !== undefined && combo >= 3 && (
        <span key={combo} className="animate-pop inline-flex items-center gap-1 font-display font-bold text-accent" aria-label={`ถูกติดกัน ${combo} ข้อ`}>
          <Flame size={ICON.md} className="fill-orange-400" aria-hidden /> {combo}
        </span>
      )}
    </div>
  );
}

interface Done {
  correct: number;
  total: number;
  xp: number;
  seconds: number;
  bestCombo: number;
  levelBefore: number;
  levelAfter: number;
}

/** Finish screen: stars, XP count-up, accuracy, time, best combo; level-up and confetti. */
function Finish({ done, subject, onAgain }: { done: Done; subject: Subject; onAgain: () => void }) {
  const navigate = useNavigate();
  const stars = starsFor(done.correct, done.total);
  const [shownXp, setShownXp] = useState(0);
  useEffect(() => {
    sounds.complete();
    if (done.levelAfter > done.levelBefore) setTimeout(() => sounds.levelUp(), 600);
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return setShownXp(done.xp);
    let v = 0;
    const t = setInterval(() => {
      v = Math.min(done.xp, v + Math.max(1, Math.ceil(done.xp / 30)));
      setShownXp(v);
      if (v >= done.xp) clearInterval(t);
    }, 30);
    return () => clearInterval(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const pct = done.total ? Math.round((done.correct / done.total) * 100) : 100;
  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col items-center justify-center gap-5 px-4 py-8 text-center">
      <Confetti run />
      <Mascot mood={pct >= 70 ? 'cheer' : 'think'} size={132} className="animate-pop" />
      <div className="flex gap-2" role="img" aria-label={`ได้ ${stars} ดาว`}>
        {[1, 2, 3].map((i) => (
          <Star key={i} size={i === 2 ? 72 : 56} strokeWidth={2} aria-hidden
            className={`animate-pop ${i <= stars ? 'fill-amber-400 text-amber-500' : 'text-border'} ${i === 2 ? '-mt-4' : ''}`}
            style={{ animationDelay: `${i * 180}ms` }} />
        ))}
      </div>
      <h1 className="text-3xl font-bold">{pct === 100 ? 'เป๊ะทุกข้อ!' : pct >= 70 ? 'เก่งมาก!' : 'จบบทเรียนแล้ว!'}</h1>
      {done.levelAfter > done.levelBefore && (
        <p className="animate-pop rounded-2xl bg-primary px-4 py-2 font-display text-lg font-bold text-on-primary" role="status">เลเวลอัป! Lv.{done.levelAfter}</p>
      )}
      <div className="grid w-full max-w-sm grid-cols-3 gap-3">
        {[
          { icon: Zap, label: 'XP', value: `+${shownXp}`, cls: 'border-amber-400 text-amber-800' },
          { icon: Target, label: 'ถูก', value: `${pct}%`, cls: 'border-success text-success' },
          { icon: Clock, label: 'เวลา', value: formatClock(done.seconds), cls: 'border-primary text-primary' },
        ].map(({ icon: I, label, value, cls }) => (
          <div key={label} className={`animate-fade-in rounded-2xl border-2 bg-card p-3 ${cls}`}>
            <p className="flex items-center justify-center gap-1 text-xs font-bold uppercase"><I size={14} aria-hidden /> {label}</p>
            <p className="font-display text-2xl font-bold" aria-live="polite">{value}</p>
          </div>
        ))}
      </div>
      {done.bestCombo >= 3 && <p className="text-sm font-semibold text-accent">ถูกติดกันสูงสุด {done.bestCombo} ข้อ 🔥</p>}
      <div className="flex w-full max-w-sm flex-col gap-2 pt-2">
        <button className="btn-cta w-full py-3 text-lg" onClick={() => navigate('/')} autoFocus>ไปต่อ</button>
        <button className="btn-ghost w-full" onClick={onAgain}>ฝึกบทนี้อีกครั้ง</button>
      </div>
      <span className="sr-only">{subject.name}</span>
    </div>
  );
}

function LearnCards({ lesson, step, subject, data }: { lesson: LessonCards; step: PathStep; subject: Subject; data: AppData }) {
  const [i, setI] = useState(0);
  const [done, setDone] = useState<Done | null>(null);
  const [startedAt] = useState(Date.now());
  const leave = useLeave();
  const game = useGame(data);
  const card = lesson.cards[i];
  async function finish() {
    const xp = XP.learn;
    await addXp(db, todayISO(), xp);
    await saveLessonResult(db, { key: step.key, stars: 3, correct: lesson.cards.length, total: lesson.cards.length, xp, completedAt: Date.now() });
    setDone({ correct: 1, total: 1, xp, seconds: Math.round((Date.now() - startedAt) / 1000), bestCombo: 0, levelBefore: game.level.level, levelAfter: levelOf(game.xp + xp).level });
  }
  if (done) return <Finish done={done} subject={subject} onAgain={() => { setDone(null); setI(0); }} />;
  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col">
      <TopBar value={(i + 1) / lesson.cards.length} onClose={leave} />
      <main className="flex-1 px-4 pb-32">
        <p className="text-sm font-semibold" style={{ color: subject.color }}>สรุป · {lesson.title}</p>
        <article key={i} className="card animate-fade-in mt-3 space-y-3">
          {card.title && <h1 className="text-2xl font-bold">{card.title}</h1>}
          <RichText as="div" className="text-lg leading-relaxed" text={card.text} format={card.format} />
          {card.image && <FigureImage id={card.image} alt={card.title ?? `การ์ดที่ ${i + 1}`} />}
        </article>
        <p className="mt-2 text-center text-sm text-muted-fg">การ์ด {i + 1} จาก {lesson.cards.length}</p>
      </main>
      <div className="fixed inset-x-0 bottom-0 border-t-2 border-border bg-card px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        <div className="mx-auto flex max-w-2xl gap-2">
          {i > 0 && <button className="btn-ghost flex-1" onClick={() => { sounds.tap(); setI(i - 1); }}>ย้อนกลับ</button>}
          <button className="btn-cta flex-[2] py-3 text-lg" onClick={() => { sounds.tap(); i + 1 < lesson.cards.length ? setI(i + 1) : finish(); }}>
            {i + 1 < lesson.cards.length ? 'ถัดไป' : 'เข้าใจแล้ว!'}
          </button>
        </div>
      </div>
    </div>
  );
}

interface Item {
  topicId: number;
  no: number;
  retry: number; // 0 = first time in this lesson; later rounds re-ask a missed question
  /** Known before: a card or fill-in comes back as type-the-answer (recall, not recognition). */
  recall?: boolean;
}

/**
 * mode 'path': a step of the learning path. 'redo': one question from the review list — no result, no bonus,
 * straight back. 'daily': today's review across chapters (`items`), finished like a path step.
 */
export function QuestionLesson({ step, subject, data, mode = 'path', items }: { step: PathStep; subject: Subject; data: AppData; mode?: 'path' | 'redo' | 'daily'; items?: { topicId: number; no: number }[] }) {
  const review = mode === 'redo';
  const leave = useLeave(review);
  const navigate = useNavigate();
  const game = useGame(data);
  const isTest = step.kind === 'test';
  const [run, setRun] = useState(0);
  const build = (): Item[] => {
    const list = items ?? (isTest ? pickTestQuestions(step.nos!, data.statesByTopic.get(step.topicId!)) : step.nos!).map((no) => ({ topicId: step.topicId!, no }));
    return list
      .filter((x) => data.questionsByTopic.get(x.topicId)?.has(x.no))
      .map((x) => {
        const q = data.questionsByTopic.get(x.topicId)!.get(x.no)!;
        const st = data.statesByTopic.get(x.topicId)?.get(x.no);
        return { ...x, retry: 0, recall: (q.type === 'flash' || q.type === 'fill') && !!st && st.status !== 'wrong' };
      });
  };
  const [queue, setQueue] = useState<Item[]>(build);
  const firstRound = useRef(queue.length);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number[]>([]);
  const [typed, setTyped] = useState('');
  const [self, setSelf] = useState<boolean | null>(null);
  const [quick, setQuick] = useState<boolean | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [checked, setChecked] = useState(false);
  const [reason, setReason] = useState<MistakeReason | undefined>();
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [correctFirst, setCorrectFirst] = useState(0);
  const [xpSum, setXpSum] = useState(0);
  const [startedAt, setStartedAt] = useState(Date.now());
  const [done, setDone] = useState<Done | null>(null);
  const [shake, setShake] = useState(0);

  const item = queue[idx];
  const topic = item ? data.topics.find((t) => t.id === item.topicId) : undefined;
  const states = item ? data.statesByTopic.get(item.topicId) : undefined;
  const q = item ? data.questionsByTopic.get(item.topicId)?.get(item.no) : undefined;
  const itemSubject = data.subjects.find((x) => x.id === topic?.subjectId) ?? subject;
  const recall = !!item?.recall;
  const quickType = isQuick(q);
  const correct = !q ? false : quickType ? quick === true : isCorrect(q, picked, typed, self);
  const noKey = q ? q.answer === null || q.answer === '' : false;
  const isChoice = q?.type === 'choice' || q?.type === 'multi';
  const answers = choiceAnswers(q);
  const label = (i: number) => (itemSubject.key === 'english' ? 'abcd'[i] ?? String(i + 1) : String(i + 1));
  const passage = q?.passageId ? data.passageById.get(q.passageId) : undefined;
  const asked = item && topic ? !!data.noteRows.get(`${topic.id}:${item.no}`)?.askTeacher : false;
  const canCheck = q && (quickType ? quick !== null : q.type === 'open' || noKey ? self !== null : isChoice ? picked.length > 0 : typed.trim() !== '');
  // Short choices (numbers, words) fit two per row; long ones stay a list.
  const compact = isChoice && (q?.choices ?? []).every((c) => !choiceImage(c) && choiceText(c).length <= 16);

  useEffect(() => setSoundEnabled(data.settings?.sound !== false), [data.settings?.sound]);

  function check(selfGrade?: boolean) {
    if (!q) return;
    const ok = selfGrade ?? correct;
    if (selfGrade !== undefined) setSelf(selfGrade);
    setChecked(true);
    if (ok) {
      const c = combo + 1;
      setCombo(c);
      setBestCombo((b) => Math.max(b, c));
      sounds.correct(c);
    } else {
      setCombo(0);
      setShake((n) => n + 1);
      sounds.wrong();
      buzz();
    }
  }

  async function next() {
    if (!q || !item || !topic) return;
    const ok = self ?? correct;
    let gained = 0;
    if (item.retry === 0) {
      // First time in this lesson: saved like any practice (review schedule, notebook, stats).
      const seenBefore = !!states?.has(item.no);
      await saveMarks(db, [{ topicId: topic.id!, problemNo: item.no, result: ok ? 'correct' : 'wrong', reason: ok ? undefined : reason }], todayISO(), seenBefore);
      if (ok) {
        gained = quickType ? (seenBefore ? XP.quickRedo : XP.quick) : seenBefore ? XP.redo : XP.first;
        setCorrectFirst((n) => n + 1);
      }
    } else if (ok) {
      gained = 2; // fixing a miss in the same lesson: a little XP, not saved again
    }
    let nextQueue = queue;
    if (!ok && !isTest && item.retry < 2) nextQueue = [...queue, { topicId: item.topicId, no: item.no, retry: item.retry + 1 }];
    if (gained) {
      await addXp(db, todayISO(), gained);
      setXpSum((x) => x + gained);
    }
    setQueue(nextQueue);
    setPicked([]);
    setTyped('');
    setSelf(null);
    setQuick(null);
    setFlipped(false);
    setChecked(false);
    setReason(undefined);
    if (idx + 1 < nextQueue.length) {
      setIdx(idx + 1);
      window.scrollTo({ top: 0 });
      return;
    }
    // Finished
    if (review) return navigate(-1);
    const total = firstRound.current;
    const right = correctFirst + (item.retry === 0 && ok ? 1 : 0);
    const stars = starsFor(right, total);
    const bonus = review ? 0 : XP.step + (right === total ? XP.perfect : 0);
    if (bonus) await addXp(db, todayISO(), bonus);
    const xp = xpSum + gained + bonus;
    if (!review) await saveLessonResult(db, { key: step.key, stars, correct: right, total, xp, completedAt: Date.now() });
    setDone({ correct: right, total, xp, seconds: Math.round((Date.now() - startedAt) / 1000), bestCombo, levelBefore: game.level.level, levelAfter: levelOf(game.xp + xp).level });
  }

  function again() {
    const fresh = build();
    firstRound.current = fresh.length;
    setQueue(fresh);
    setIdx(0);
    setCombo(0);
    setBestCombo(0);
    setCorrectFirst(0);
    setXpSum(0);
    setStartedAt(Date.now());
    setDone(null);
    setRun((r) => r + 1);
  }

  if (done) return <Finish done={done} subject={subject} onAgain={again} />;
  if (!q || !topic) return <Navigate to="/" replace />;

  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col" key={run}>
      <TopBar value={idx / queue.length} onClose={leave} combo={combo} />
      <main className="flex-1 space-y-3 px-4 pb-72">
        <p className="flex flex-wrap items-baseline gap-x-2 text-sm font-semibold" style={{ color: subject.color }}>
          <span>{item.retry ? 'ลองอีกครั้ง' : review ? 'ทำใหม่' : isTest ? 'ด่านท้ายบท' : step.title}{mode === 'daily' ? ` · ${itemSubject.name}` : ''}</span>
          <span className="font-normal text-muted-fg">{recall ? 'พิมพ์คำตอบจากความจำ' : quickType ? QUICK_HINT[q.type] : `${topic.name} · ข้อ ${q.no}`}</span>
        </p>
        {quickType ? (
          <div key={`${idx}-${run}`} className={shake && checked && !(self ?? correct) && q.type !== 'match' ? 'animate-shake' : ''}>
            {q.type === 'flash' && recall ? (
              <div className="space-y-4">
                <Flash q={q} seed="" checked={checked} onResult={() => {}} flipped={flipped} />
                <div>
                  <label className="label" htmlFor="recall-input">พิมพ์คำตอบ</label>
                  <input id="recall-input" className="input text-lg" value={typed} disabled={flipped} autoFocus onChange={(e) => setTyped(e.target.value)} />
                </div>
              </div>
            ) : q.type === 'flash' ? (
              <Flash q={q} seed="" checked={checked} onResult={() => {}} flipped={flipped} onFlip={() => setFlipped(true)} />
            ) : (
              <QuickExercise
                q={q}
                seed={`${q.key}:${idx}:${run}`}
                checked={checked}
                recall={recall}
                onResult={(ok, final) => {
                  setQuick(ok);
                  if (final && ok !== null) check(ok);
                }}
              />
            )}
          </div>
        ) : (
        <article key={`${idx}-${shake}`} className={`card space-y-4 ${shake && checked && !correct ? 'animate-shake' : ''}`} aria-labelledby="lesson-q">
          {q.audio && <AudioClip id={q.audio} label={`เสียงข้อ ${q.no}`} />}
          <RichText as="p" id="lesson-q" className="text-xl leading-relaxed font-semibold" text={q.text} format={q.format} />
          {passage && (
            <details className="rounded-2xl bg-muted/60 px-3">
              <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-semibold text-primary"><BookOpen size={ICON.sm} aria-hidden /> อ่านบทอ่าน / ข้อมูลประกอบ</summary>
              <div className="pb-3">
                {passage.audio && <div className="mt-2"><AudioClip id={passage.audio} label="เสียงประกอบบทอ่าน" /></div>}
                {passage.text && <RichText as="p" className="mt-2 leading-relaxed" text={passage.text} format={passage.format} />}
                {passage.image && <div className="mt-2"><FigureImage id={passage.image} alt="รูปประกอบบทอ่าน" /></div>}
              </div>
            </details>
          )}
          {q.image && <FigureImage id={q.image} alt={`รูปประกอบข้อ ${q.no}`} />}
          {q.type === 'multi' && <p className="text-sm font-semibold text-primary">เลือกได้มากกว่า 1 ข้อ</p>}
          {isChoice && (
            <div className={compact ? 'grid grid-cols-2 gap-3' : 'space-y-2.5'} role="group" aria-label="ตัวเลือก">
              {(q.choices ?? []).map((c, i) => {
                const n = i + 1;
                const sel = picked.includes(n);
                const isAns = checked && !noKey && answers.includes(n);
                const bad = checked && !noKey && sel && !answers.includes(n);
                const img = choiceImage(c);
                return (
                  <button
                    key={i}
                    disabled={checked}
                    aria-pressed={sel}
                    aria-label={`ตัวเลือก ${label(i)}: ${choiceText(c) || 'รูปภาพ'}${isAns ? ' (คำตอบที่ถูก)' : bad ? ' (ที่เลือก ผิด)' : ''}`}
                    onClick={() => { sounds.tap(); setPicked((cur) => (q.type === 'multi' ? (cur.includes(n) ? cur.filter((x) => x !== n) : [...cur, n].sort()) : [n])); }}
                    className={`flex w-full items-center gap-3 rounded-2xl border-2 text-left transition-[transform,background-color,border-color] duration-100 active:translate-y-0.5 disabled:cursor-default ${compact ? 'min-h-16 justify-center px-3 py-2 text-center text-xl font-semibold' : 'min-h-14 p-3 text-base'} ${
                      isAns ? 'border-success bg-success-bg text-success' : bad ? 'border-danger bg-danger-bg text-danger' : sel ? 'border-primary bg-primary/10 shadow-[0_4px_0_0_var(--color-primary)]' : 'border-border bg-card shadow-[0_4px_0_0_var(--color-border)]'
                    }`}
                  >
                    {compact ? (
                      (isAns || bad) && <span className="sr-only">{isAns ? 'ถูก' : 'ผิด'}</span>
                    ) : (
                      <span className={`grid h-8 w-8 shrink-0 place-items-center ${q.type === 'multi' ? 'rounded-lg' : 'rounded-full'} text-sm font-bold ${sel || isAns ? 'bg-fg text-white' : 'bg-muted'}`} aria-hidden>
                        {isAns ? <Check size={ICON.sm} strokeWidth={3} /> : bad ? <X size={ICON.sm} strokeWidth={3} /> : label(i)}
                      </span>
                    )}
                    <span className={compact ? '' : 'min-w-0 flex-1 space-y-2'}>
                      {choiceText(c) && <RichText text={choiceText(c)} format={q.format} />}
                      {img && <FigureImage id={img} alt={`ตัวเลือก ${label(i)}`} inline />}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
          {q.type === 'short' && (
            <div>
              <label className="label" htmlFor="lesson-short">คำตอบ</label>
              <input id="lesson-short" className="input text-lg" value={typed} disabled={checked} onChange={(e) => setTyped(e.target.value)} />
            </div>
          )}
        </article>
        )}
      </main>

      {/* Bottom bar: check, then feedback */}
      <div className={`fixed inset-x-0 bottom-0 z-20 border-t-2 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] ${!checked ? 'border-border bg-card' : (self ?? correct) ? 'animate-slide-up border-success/30 bg-success-bg' : 'animate-slide-up border-danger/30 bg-danger-bg'}`}>
        <div className="mx-auto max-w-2xl space-y-3">
          {!checked ? (
            q.type === 'flash' && recall ? (
              flipped ? <FlashGrade onGrade={(ok) => check(ok)} yes="ตอบถูก" no="ยังไม่ถูก" /> : (
                <button className="btn-cta w-full py-3 text-lg" disabled={!typed.trim()} onClick={() => {
                  setFlipped(true);
                  // Same words: right at once. Otherwise compare with the card and say honestly.
                  if (norm(typed) === norm(q.back ?? '')) check(true);
                }}>ตรวจคำตอบ</button>
              )
            ) : q.type === 'flash' ? (
              flipped ? <FlashGrade onGrade={(ok) => check(ok)} /> : <button className="btn-cta w-full py-3 text-lg" onClick={() => { sounds.tap(); setFlipped(true); }}>พลิกดูคำตอบ</button>
            ) : q.type === 'tf' || q.type === 'match' ? (
              <p className="py-2 text-center text-sm text-muted-fg">{QUICK_HINT[q.type]}</p>
            ) : q.type === 'fill' || q.type === 'order' ? (
              <button className="btn-cta w-full py-3 text-lg" disabled={!canCheck} onClick={() => check(quick ?? false)}>ตรวจคำตอบ</button>
            ) : q.type === 'open' || noKey ? (
              <div className="flex gap-2">
                <button className="btn-ghost flex-1" onClick={() => check(true)}>ดูเฉลย · ฉันตอบถูก</button>
                <button className="btn-ghost flex-1" onClick={() => check(false)}>ดูเฉลย · ฉันตอบผิด</button>
              </div>
            ) : (
              <button className="btn-cta w-full py-3 text-lg" disabled={!canCheck} onClick={() => check()}>ตรวจคำตอบ</button>
            )
          ) : (
            <>
              <div className="flex items-center gap-3">
              <Mascot mood={(self ?? correct) ? 'happy' : 'think'} size={52} className="shrink-0" />
              <p className={`flex min-w-0 flex-1 items-center gap-2 font-display text-2xl font-bold ${(self ?? correct) ? 'text-success' : 'text-danger'}`} role="status">
                {(self ?? correct) ? <Check size={28} strokeWidth={3} aria-hidden /> : <X size={28} strokeWidth={3} aria-hidden />}
                <RichText format={q.format} text={(self ?? correct) ? ['ยอดเยี่ยม!', 'ถูกต้อง!', 'เก่งมาก!'][idx % 3] : q.type === 'flash' ? (recall ? quickAnswerText(q) : 'ไม่เป็นไร เดี๋ยวทวนอีกรอบ') : q.type === 'match' ? 'จับคู่ครบแล้ว แต่มีผิดบ้าง' : quickType ? quickAnswerText(q) : isChoice && !noKey ? `คำตอบคือข้อ ${answers.map((a) => label(a - 1)).join(', ')}` : q.type === 'short' && !noKey ? `คำตอบคือ ${q.answer}` : 'ไว้ทวนอีกครั้ง'} />
              </p>
              </div>
              {q.solution && (
                <details className="max-h-48 overflow-y-auto rounded-2xl bg-card/80 px-3">
                  <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-semibold"><Lightbulb size={ICON.sm} aria-hidden /> ดูเฉลย</summary>
                  <RichText as="p" className="mt-1 text-sm leading-relaxed" text={q.solution} format={q.format} />
                </details>
              )}
              {!(self ?? correct) && item.retry === 0 && !quickType && (
                <div className="flex flex-wrap gap-2" role="group" aria-label="ผิดเพราะอะไร">
                  {(Object.keys(MISTAKE_LABELS) as MistakeReason[]).filter((r) => r !== 'time').map((r) => (
                    <button key={r} className="chip" aria-pressed={reason === r} onClick={() => setReason(r)}>{MISTAKE_LABELS[r]}</button>
                  ))}
                  <button className="chip" aria-pressed={asked} onClick={() => setAskTeacher(db, topic.id!, item.no, !asked)}>
                    <CircleHelp size={ICON.sm} aria-hidden /> ถามครู
                  </button>
                </div>
              )}
              <button className={`btn w-full py-3 text-lg text-white ${(self ?? correct) ? 'bg-success shadow-[0_4px_0_0_#065f46]' : 'bg-danger shadow-[0_4px_0_0_#7f1d1d]'}`} onClick={next} autoFocus>
                ต่อไป <ArrowRight size={ICON.md} aria-hidden />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
