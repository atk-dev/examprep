import { useEffect, useMemo, useState } from 'react';
import { Check, RotateCw, ThumbsDown, ThumbsUp, X } from 'lucide-react';
import type { Question } from '../types';
import RichText, { plainOf } from './RichText';
import { normAnswer, normAnswer as norm } from '../logic/richText';
import { ICON } from './ui';
import { buzz, sounds } from '../native/sound';

/**
 * The quick exercise types (bank 1.3 or made from the book): one-tap answers instead of reading
 * four long choices. Each reports its result through `onResult` (true = right first time).
 *  flash  – tap to flip, then say whether you knew it (self-graded)
 *  tf     – ถูก / ผิด buttons, checked at once
 *  match  – tap a left tile then its partner; done when every pair is found
 *  fill   – tap words from the bank into the blanks, then check
 *  order  – tap tiles in order, then check
 */
export const isQuick = (q: Question | undefined) => !!q && ['flash', 'tf', 'match', 'fill', 'order'].includes(q.type);

/** Stable shuffle seeded by a string, so a re-render never reorders tiles under the finger. */
export function seededShuffle<T>(list: T[], seed: string): T[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  const rand = () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  // Never start in the right order when there is more than one way to arrange.
  if (out.length > 1 && out.every((x, i) => x === list[i])) out.push(out.shift()!);
  return out;
}

export { normAnswer as norm };

/** What to show under "not quite": the right answer in the exercise's own terms. */
export function quickAnswerText(q: Question): string {
  if (q.type === 'tf') return `คำตอบคือ “${q.answer ? 'ถูก' : 'ผิด'}”`;
  if (q.type === 'fill' && Array.isArray(q.answer)) return `คำตอบคือ ${q.answer.join(', ')}`;
  if (q.type === 'order' && q.items) return `ลำดับที่ถูก: ${q.items.join(' → ')}`;
  if (q.type === 'flash') return `คำตอบคือ “${q.back ?? ''}”`;
  return 'ไว้ทวนอีกครั้ง';
}

export const QUICK_HINT: Record<string, string> = {
  flash: 'แตะการ์ดเพื่อดูคำตอบ',
  tf: 'ข้อความนี้ถูกหรือผิด?',
  match: 'แตะคู่ที่ไปด้วยกัน',
  fill: 'แตะคำเพื่อเติมในช่องว่าง',
  order: 'แตะเรียงตามลำดับ',
};

interface Props {
  q: Question;
  /** A new value restarts the exercise (next item, retry round). */
  seed: string;
  checked: boolean;
  /** tf/match: final result. fill/order: null until every slot is filled, then the would-be result. */
  onResult: (ok: boolean | null, final: boolean) => void;
  /** fill: type the words instead of picking them from the bank. */
  recall?: boolean;
}

export default function QuickExercise(props: Props) {
  const { q } = props;
  if (q.type === 'flash') return <Flash {...props} />;
  if (q.type === 'tf') return <TrueFalse {...props} />;
  if (q.type === 'match') return <Match {...props} />;
  if (q.type === 'fill') return <Fill {...props} />;
  return <Order {...props} />;
}

/** Flash card: the bottom bar asks "จำได้ / ยังไม่แม่น" once it has been flipped. */
export function Flash({ q, checked, onFlip, flipped }: Props & { flipped?: boolean; onFlip?: () => void }) {
  return (
    <button
      type="button"
      onClick={() => { if (!flipped) { sounds.tap(); onFlip?.(); } }}
      aria-label={flipped ? `ด้านหลัง: ${q.back}` : onFlip ? 'แตะเพื่อพลิกดูคำตอบ' : `บัตรคำ: ${q.text}`}
      aria-live="polite"
      className="block w-full [perspective:1200px]"
      disabled={checked}
    >
      <span className={`relative grid ${onFlip ? 'min-h-60' : 'min-h-40'} w-full transition-transform duration-500 [transform-style:preserve-3d] motion-reduce:transition-none ${flipped ? '[transform:rotateY(180deg)]' : ''}`}>
        <span className="col-start-1 row-start-1 flex flex-col items-center justify-center gap-3 rounded-3xl border-2 border-border bg-card p-6 text-center shadow-[0_6px_0_0_var(--color-border)] [backface-visibility:hidden]">
          <RichText as="span" className="text-2xl leading-relaxed font-bold" text={q.text} format={q.format} />
          {onFlip && <span className="inline-flex items-center gap-1 text-sm font-semibold text-primary"><RotateCw size={ICON.sm} aria-hidden /> แตะเพื่อพลิก</span>}
        </span>
        <span className="col-start-1 row-start-1 flex flex-col items-center justify-center gap-2 rounded-3xl border-2 border-primary bg-primary/10 p-6 text-center shadow-[0_6px_0_0_var(--color-primary)] [backface-visibility:hidden] [transform:rotateY(180deg)]">
          <span className="text-sm font-semibold text-muted-fg">คำตอบ</span>
          <RichText as="span" className="text-2xl leading-relaxed font-bold text-primary" text={q.back ?? ''} format={q.format} />
        </span>
      </span>
    </button>
  );
}

function TrueFalse({ q, checked, onResult }: Props) {
  const [picked, setPicked] = useState<boolean | null>(null);
  const lines = q.text.split('\n');
  const pick = (v: boolean) => {
    setPicked(v);
    onResult(v === q.answer, true);
  };
  return (
    <div className="space-y-4">
      <div className="rounded-3xl border-2 border-border bg-card p-5 text-center">
        <RichText as="p" className="text-xl leading-relaxed font-semibold" text={lines[0]} format={q.format} />
        {lines.slice(1).map((l, i) => <RichText key={i} as="p" className="mt-2 text-2xl font-bold text-primary" text={l} format={q.format} />)}
      </div>
      <div className="grid grid-cols-2 gap-3" role="group" aria-label="ถูกหรือผิด">
        {([true, false] as const).map((v) => {
          const right = checked && q.answer === v;
          const wrong = checked && picked === v && q.answer !== v;
          return (
            <button key={String(v)} disabled={checked} aria-pressed={picked === v} onClick={() => pick(v)}
              className={`flex min-h-20 flex-col items-center justify-center gap-1 rounded-2xl border-2 font-display text-xl font-bold transition-transform active:translate-y-0.5 disabled:cursor-default ${
                right ? 'border-success bg-success-bg text-success' : wrong ? 'border-danger bg-danger-bg text-danger' : v ? 'border-success/40 bg-card text-success shadow-[0_4px_0_0_var(--color-border)]' : 'border-danger/40 bg-card text-danger shadow-[0_4px_0_0_var(--color-border)]'
              }`}>
              {v ? <Check size={ICON.lg} strokeWidth={3} aria-hidden /> : <X size={ICON.lg} strokeWidth={3} aria-hidden />}
              {v ? 'ถูก' : 'ผิด'}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Match({ q, seed, checked, onResult }: Props) {
  const pairs = q.pairs ?? [];
  const lefts = useMemo(() => seededShuffle(pairs.map((_, i) => i), `${seed}:l`), [seed]); // eslint-disable-line react-hooks/exhaustive-deps
  const rights = useMemo(() => seededShuffle(pairs.map((_, i) => i), `${seed}:r`), [seed]); // eslint-disable-line react-hooks/exhaustive-deps
  const [sel, setSel] = useState<{ side: 'l' | 'r'; i: number } | null>(null);
  const [doneL, setDoneL] = useState<number[]>([]);
  const [doneR, setDoneR] = useState<number[]>([]);
  const [miss, setMiss] = useState<{ l: number; r: number } | null>(null);
  const [mistakes, setMistakes] = useState(0);
  useEffect(() => {
    if (!miss) return;
    const t = setTimeout(() => setMiss(null), 600);
    return () => clearTimeout(t);
  }, [miss]);

  const tap = (side: 'l' | 'r', i: number) => {
    if (checked) return;
    if (!sel || sel.side === side) {
      sounds.tap();
      setSel({ side, i });
      return;
    }
    const l = side === 'l' ? i : sel.i;
    const r = side === 'r' ? i : sel.i;
    setSel(null);
    // Matched by text, so two pairs with the same right-hand side are interchangeable.
    if (norm(pairs[l].right) === norm(pairs[r].right)) {
      const nl = [...doneL, l];
      setDoneL(nl);
      setDoneR([...doneR, r]);
      if (nl.length === pairs.length) onResult(mistakes === 0, true);
      else sounds.correct(1);
    } else {
      setMistakes((m) => m + 1);
      setMiss({ l, r });
      sounds.wrong();
      buzz();
    }
  };
  const tile = (side: 'l' | 'r', i: number, text: string, done: boolean) => {
    const active = sel?.side === side && sel.i === i;
    const bad = miss && (side === 'l' ? miss.l === i : miss.r === i);
    return (
      <button key={`${side}${i}`} disabled={done || checked} aria-pressed={active} onClick={() => tap(side, i)}
        aria-label={`${plainOf(text, q.format)}${done ? ' (จับคู่แล้ว)' : ''}`}
        className={`min-h-16 w-full rounded-2xl border-2 px-3 py-2 text-base leading-snug font-semibold transition-[transform,background-color,border-color,opacity] active:translate-y-0.5 disabled:cursor-default ${
          done ? 'border-success/40 bg-success-bg text-success opacity-60' : bad ? 'animate-shake border-danger bg-danger-bg text-danger' : active ? 'border-primary bg-primary/10 text-primary shadow-[0_4px_0_0_var(--color-primary)]' : 'border-border bg-card shadow-[0_4px_0_0_var(--color-border)]'
        }`}>
        <RichText text={text} format={q.format} />
      </button>
    );
  };
  return (
    <div className="space-y-3">
      <RichText as="p" className="text-lg font-semibold" text={q.text} format={q.format} />
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-3" role="group" aria-label="ด้านซ้าย">{lefts.map((i) => tile('l', i, pairs[i].left, doneL.includes(i)))}</div>
        <div className="space-y-3" role="group" aria-label="ด้านขวา">{rights.map((i) => tile('r', i, pairs[i].right, doneR.includes(i)))}</div>
      </div>
      {mistakes > 0 && <p className="text-sm text-muted-fg" aria-live="polite">จับผิด {mistakes} ครั้ง</p>}
    </div>
  );
}

/** Word tiles shared by fill and order: tap from the pool into the answer, tap back to remove. */
function useTiles(words: string[], seed: string) {
  const pool = useMemo(() => seededShuffle(words.map((w, i) => ({ w, i })), seed), [seed]); // eslint-disable-line react-hooks/exhaustive-deps
  const [placed, setPlaced] = useState<number[]>([]); // indexes into pool
  return { pool, placed, setPlaced };
}

function Fill(props: Props) {
  return props.recall ? <FillTyped {...props} /> : <FillBank {...props} />;
}

/** Recall round: type each missing word (no word bank). */
function FillTyped({ q, checked, onResult }: Props) {
  const answer = Array.isArray(q.answer) ? (q.answer as string[]) : [];
  const parts = q.text.split('___');
  const [typed, setTyped] = useState<string[]>(() => answer.map(() => ''));
  const update = (i: number, v: string) => {
    const next = typed.map((t, k) => (k === i ? v : t));
    setTyped(next);
    onResult(next.every((t) => t.trim()) ? next.every((t, k) => norm(t) === norm(answer[k])) : null, false);
  };
  return (
    <p className="rounded-3xl border-2 border-border bg-card p-5 text-xl leading-[2.6]">
      {parts.map((t, i) => (
        <span key={i}>
          <RichText text={t} format={q.format} />
          {i < parts.length - 1 && (
            <input
              aria-label={`ช่องที่ ${i + 1}`}
              value={typed[i]}
              disabled={checked}
              autoFocus={i === 0}
              onChange={(e) => update(i, e.target.value)}
              size={Math.max(4, answer[i]?.length ?? 4)}
              className={`mx-1 inline-block min-h-11 rounded-xl border-b-4 bg-muted px-2 text-center align-middle font-bold outline-none focus:border-primary ${
                checked ? (norm(typed[i]) === norm(answer[i]) ? 'border-success text-success' : 'border-danger text-danger') : 'border-border'
              }`}
            />
          )}
        </span>
      ))}
    </p>
  );
}

function FillBank({ q, seed, checked, onResult }: Props) {
  const answer = Array.isArray(q.answer) ? (q.answer as string[]) : [];
  const parts = q.text.split('___');
  const { pool, placed, setPlaced } = useTiles([...answer, ...(q.bank ?? [])], seed);
  const update = (next: number[]) => {
    setPlaced(next);
    onResult(next.length === answer.length ? next.every((p, i) => norm(pool[p].w) === norm(answer[i])) : null, false);
  };
  return (
    <div className="space-y-5">
      <p className="rounded-3xl border-2 border-border bg-card p-5 text-xl leading-[2.4]">
        {parts.map((t, i) => (
          <span key={i}>
            <RichText text={t} format={q.format} />
            {i < parts.length - 1 && (
              <button
                disabled={checked || placed[i] === undefined}
                onClick={() => { sounds.tap(); update(placed.slice(0, i)); }}
                aria-label={placed[i] !== undefined ? `ช่องที่ ${i + 1}: ${plainOf(pool[placed[i]].w, q.format)} (แตะเพื่อเอาออก)` : `ช่องที่ ${i + 1} ว่าง`}
                className={`mx-1 inline-flex min-h-11 min-w-20 items-center justify-center rounded-xl border-b-4 px-2 align-middle font-bold ${
                  checked ? (placed[i] !== undefined && norm(pool[placed[i]].w) === norm(answer[i]) ? 'border-success text-success' : 'border-danger text-danger') : placed[i] !== undefined ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-muted'
                }`}>
                {placed[i] !== undefined ? pool[placed[i]].w : ''}
              </button>
            )}
          </span>
        ))}
      </p>
      <WordPool format={q.format} pool={pool} placed={placed} disabled={checked || placed.length >= answer.length} onPick={(p) => { sounds.tap(); update([...placed, p]); }} />
    </div>
  );
}

function Order({ q, seed, checked, onResult }: Props) {
  const items = q.items ?? [];
  const { pool, placed, setPlaced } = useTiles(items, seed);
  const update = (next: number[]) => {
    setPlaced(next);
    onResult(next.length === items.length ? next.every((p, i) => norm(pool[p].w) === norm(items[i])) : null, false);
  };
  return (
    <div className="space-y-5">
      <RichText as="p" className="text-lg font-semibold" text={q.text} format={q.format} />
      <ol className="min-h-20 space-y-2 rounded-3xl border-2 border-dashed border-border p-3" aria-label="ลำดับที่เลือก">
        {placed.length === 0 && <li className="py-4 text-center text-sm text-muted-fg">แตะข้อด้านล่างตามลำดับ</li>}
        {placed.map((p, k) => (
          <li key={p}>
            <button disabled={checked} onClick={() => { sounds.tap(); update(placed.filter((x) => x !== p)); }}
              aria-label={`ลำดับที่ ${k + 1}: ${plainOf(pool[p].w, q.format)} (แตะเพื่อเอาออก)`}
              className={`flex min-h-12 w-full items-center gap-3 rounded-2xl border-2 px-3 text-left font-semibold ${
                checked ? (norm(pool[p].w) === norm(items[k]) ? 'border-success bg-success-bg text-success' : 'border-danger bg-danger-bg text-danger') : 'border-primary bg-primary/10'
              }`}>
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-card text-sm font-bold" aria-hidden>{k + 1}</span>
              <RichText text={pool[p].w} format={q.format} />
            </button>
          </li>
        ))}
      </ol>
      <WordPool format={q.format} pool={pool} placed={placed} disabled={checked} onPick={(p) => { sounds.tap(); update([...placed, p]); }} />
    </div>
  );
}

function WordPool({ pool, placed, disabled, onPick, format }: { pool: { w: string }[]; placed: number[]; disabled: boolean; onPick: (p: number) => void; format?: Question['format'] }) {
  return (
    <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="คำให้เลือก">
      {pool.map((t, p) => {
        const used = placed.includes(p);
        return (
          <button key={p} disabled={disabled || used} onClick={() => onPick(p)} aria-label={plainOf(t.w, format)} aria-hidden={used || undefined} tabIndex={used ? -1 : undefined}
            className={`min-h-12 rounded-2xl border-2 px-4 text-lg font-semibold transition-transform active:translate-y-0.5 ${used ? 'invisible' : 'border-border bg-card shadow-[0_4px_0_0_var(--color-border)] disabled:opacity-50'}`}>
            <RichText text={t.w} format={format} />
          </button>
        );
      })}
    </div>
  );
}

export function FlashGrade({ onGrade, yes = 'จำได้', no = 'ยังไม่แม่น' }: { onGrade: (ok: boolean) => void; yes?: string; no?: string }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <button className="btn-ghost py-3 text-lg" onClick={() => onGrade(false)}><ThumbsDown size={ICON.md} aria-hidden /> {no}</button>
      <button className="btn-cta py-3 text-lg" onClick={() => onGrade(true)}><ThumbsUp size={ICON.md} aria-hidden /> {yes}</button>
    </div>
  );
}
