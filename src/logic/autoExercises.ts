import type { Question, Topic } from '../types';
import type { ExamDB } from '../db/db';

/**
 * Quick exercises made from a chapter's own book questions, so every chapter starts easy even
 * before a bank with hand-made flash/match/tf items arrives (bank 1.3).
 * Only short, self-contained multiple-choice/short-answer questions qualify: no pictures, passages,
 * "all of the above" answers or references to a figure/table.
 */
export const AUTO_SUFFIX = '-auto';
export const AUTO_NAME = 'แบบฝึกง่าย';
const MAX_FLASH = 10;
const MAX_TF = 10;
const MAX_MATCH = 3;
const MATCH_SIZE = 4;

const NEEDS_CONTEXT = /รูป|ภาพ|ตาราง|แผนภ|กราฟ|ข้างต้น|ข้างล่าง|ต่อไปนี้|บทความ|เรื่องที่อ่าน|ข้อความนี้/;
const META_ANSWER = /ทุกข้อ|ข้อ\s*[กขคง1-4]\b|ข้อ\s*[กขคง]\s*(และ|,)|ไม่มีข้อ|ถูกทั้ง|ผิดทั้ง|ไม่มีคำตอบ/;
const clean = (s: string) => s.replace(/\s+/g, ' ').trim();

interface Item {
  q: Question;
  front: string;
  answer: string;
  wrong: string[];
}

function itemOf(q: Question): Item | null {
  if (q.image || q.passageId || q.needsReview) return null;
  const front = clean(q.text);
  if (front.length < 6 || front.length > 140 || NEEDS_CONTEXT.test(front)) return null;
  let answer: string;
  let wrong: string[] = [];
  if (q.type === 'choice' && typeof q.answer === 'number') {
    const texts = (q.choices ?? []).map((c) => (typeof c === 'string' ? clean(c) : null));
    const at = q.answer - 1;
    const a = texts[at];
    if (!a) return null;
    answer = a;
    wrong = texts.filter((t, i): t is string => !!t && i !== at && t !== a && !META_ANSWER.test(t) && t.length <= 50);
  } else if (q.type === 'short' && typeof q.answer === 'string') {
    answer = clean(q.answer);
  } else return null;
  if (!answer || answer.length > 50 || META_ANSWER.test(answer)) return null;
  return { q, front, answer, wrong };
}

/** Up to n items spread evenly through the list (keeps the chapter's range, not just its start). */
function spread<T>(list: T[], n: number): T[] {
  if (list.length <= n) return list;
  return Array.from({ length: n }, (_, i) => list[Math.floor((i * list.length) / n)]);
}

const origin = (q: Question) => `จากข้อ ${q.no}${q.source ? ` · ${q.source}` : ''}`;

/** The quick exercises for one chapter (deterministic: same questions in, same items out). */
export function makeAutoExercises(chapterKey: string, questions: Question[]): Question[] {
  const setKey = chapterKey + AUTO_SUFFIX;
  const items = [...questions].sort((a, b) => a.no - b.no).map(itemOf).filter((x): x is Item => !!x);
  const out: Question[] = [];
  const add = (q: Omit<Question, 'key' | 'setKey' | 'no'>) => {
    const no = out.length + 1;
    out.push({ ...q, key: `${setKey}:${no}`, setKey, no, tags: ['auto'] });
  };

  for (const it of spread(items, MAX_FLASH)) {
    add({ type: 'flash', text: it.front, back: it.answer, answer: null, format: it.q.format, solution: it.q.solution, source: origin(it.q) });
  }
  spread([...items].reverse(), MAX_TF).forEach((it, i) => {
    // Alternate true and false statements; a false one needs a wrong choice to show.
    const showWrong = i % 2 === 1 && it.wrong.length > 0;
    const shown = showWrong ? it.wrong[it.q.no % it.wrong.length] : it.answer;
    add({
      type: 'tf',
      text: `${it.front}\nคำตอบคือ “${shown}”`,
      answer: !showWrong,
      format: it.q.format,
      solution: showWrong ? `คำตอบที่ถูกคือ “${it.answer}”${it.q.solution ? `\n\n${it.q.solution}` : ''}` : it.q.solution,
      source: origin(it.q),
    });
  });
  const short = items.filter((it) => it.front.length <= 80 && it.answer.length <= 30);
  const seen = new Set<string>();
  const unique = short.filter((it) => !seen.has(it.answer) && seen.add(it.answer));
  for (let g = 0; g < MAX_MATCH && (g + 1) * MATCH_SIZE <= unique.length; g++) {
    const group = unique.slice(g * MATCH_SIZE, (g + 1) * MATCH_SIZE);
    add({
      type: 'match',
      text: 'จับคู่โจทย์กับคำตอบ',
      pairs: group.map((it) => ({ left: it.front, right: it.answer })),
      answer: null,
      format: group.some((it) => it.q.format === 'rich') ? 'rich' : 'plain',
      source: `จากข้อ ${group.map((it) => it.q.no).join(', ')}`,
    });
  }
  return out;
}

const same = (a: Question[], b: Question[]) =>
  a.length === b.length && a.every((q, i) => JSON.stringify(q) === JSON.stringify(b[i]));

/**
 * Keep each chapter's "แบบฝึกง่าย" set in step with its book questions: a basic set linked to the
 * chapter (so the path shows it first and the book totals ignore it). Writes only what changed.
 */
export async function ensureAutoExercises(db: ExamDB) {
  const [topics, questions] = await Promise.all([db.topics.toArray(), db.questions.toArray()]);
  const bySet = new Map<string, Question[]>();
  for (const q of questions) {
    if (!bySet.has(q.setKey)) bySet.set(q.setKey, []);
    bySet.get(q.setKey)!.push(q);
  }
  const topicByKey = new Map(topics.filter((t) => t.key).map((t) => [t.key!, t]));
  let order = topics.reduce((m, t) => Math.max(m, t.order), -1) + 1;
  const wanted = new Set<string>();

  await db.transaction('rw', [db.topics, db.questions], async () => {
    for (const chapter of topics.filter((t) => t.key && !t.chapterKey && !t.key.endsWith(AUTO_SUFFIX))) {
      const made = makeAutoExercises(chapter.key!, bySet.get(chapter.key!) ?? []);
      if (!made.length) continue;
      const setKey = chapter.key + AUTO_SUFFIX;
      wanted.add(setKey);
      const before = (bySet.get(setKey) ?? []).sort((a, b) => a.no - b.no);
      if (!same(before, made)) {
        await db.questions.where('setKey').equals(setKey).delete();
        await db.questions.bulkPut(made);
      }
      const existing = topicByKey.get(setKey);
      if (!existing) {
        const row: Topic = { subjectId: chapter.subjectId, key: setKey, kind: 'extra', name: AUTO_NAME, order: order++, problemCount: made.length, summaryRead: false, chapterKey: chapter.key, level: 'basic' };
        await db.topics.add(row);
      } else if (existing.problemCount !== made.length) {
        await db.topics.update(existing.id!, { problemCount: made.length });
      }
    }
    // Chapters that no longer yield exercises: drop the questions (progress rows are kept).
    for (const key of bySet.keys()) {
      if (key.endsWith(AUTO_SUFFIX) && !wanted.has(key)) await db.questions.where('setKey').equals(key).delete();
    }
  });
}
