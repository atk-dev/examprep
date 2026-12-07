/**
 * Question bank format `examprep-questions`, version 1, 1.1, 1.2 or 1.3.
 * Each version only adds optional fields, so older files stay valid.
 * 1.2: sets can belong to a chapter with a level (basic → practice → exam), and `lessons`
 * carry summary cards shown before a chapter's questions on the learning path.
 * 1.3: quick exercise types — flash (card), tf (true/false), match (pairs), fill (blanks), order (arrange).
 */
export type QuestionType = 'choice' | 'multi' | 'short' | 'open' | 'flash' | 'tf' | 'match' | 'fill' | 'order';
export type TextFormat = 'plain' | 'rich';

/** A choice is plain text, or text and/or a picture (1.1). */
export type BankChoice = string | { text?: string; image?: string };

export interface BankSource {
  book?: string;
  publisher?: string;
  url?: string;
  license?: string;
}

export interface BankExam {
  id: string;
  title: string;
  school?: string;
  year?: number | null;
  file?: string;
  sessions?: { subject: string; minutes: number; questions: number }[];
  /** 1.1: where the questions come from. */
  source?: BankSource;
  language?: string;
  /** 1.2: the chapter (plan set id or another exam id) this set belongs to on the learning path. */
  chapter?: string;
  /** 1.2: where it sits in the chapter: basic first, then practice, then exam (default exam). */
  level?: BankLevel;
}
export type BankLevel = 'basic' | 'practice' | 'exam';

/** 1.2: summary cards for a chapter, shown as a "สรุป" step before its questions. */
export interface BankLesson {
  id: string;
  chapter: string;
  subject: string;
  title: string;
  cards: { title?: string; text: string; image?: string; format?: TextFormat }[];
}
export interface BankPassage {
  id: string;
  exam: string;
  subject: string;
  text: string;
  image?: string;
  audio?: string;
  format?: TextFormat;
}
export interface BankQuestion {
  id: string;
  exam: string;
  /** Any subject id (1.1); the five built-in ones get Thai names and colors automatically. */
  subject: string;
  no: number;
  type: QuestionType;
  passage?: string | null;
  text: string;
  choices?: BankChoice[];
  /** choice: 1-based index · multi: list of indexes · short: text · tf: true/false · fill: words for the blanks · null: unknown (self-graded). */
  answer: number | number[] | string | string[] | boolean | null;
  /** 1.3 flash: back of the card. */
  back?: string;
  /** 1.3 match: 3–6 pairs. */
  pairs?: { left: string; right: string }[];
  /** 1.3 order: items in the correct order. */
  items?: string[];
  /** 1.3 fill: extra wrong words for the word bank. */
  bank?: string[];
  solution?: string;
  topic?: string;
  image?: string;
  needsReview?: boolean;
  reviewNote?: string;
  /** 1.1 additions */
  points?: number;
  tags?: string[];
  page?: number | string;
  audio?: string;
  format?: TextFormat;
}
export interface BankFile {
  format: 'examprep-questions';
  version: 1 | 1.1 | 1.2 | 1.3;
  /** 1.1: display names/colors for subject ids. */
  subjects?: { id: string; name: string; color?: string }[];
  /** 1.1: default text format for every question/passage (default "plain"). */
  textFormat?: TextFormat;
  exams: BankExam[];
  passages?: BankPassage[];
  questions: BankQuestion[];
  lessons?: BankLesson[];
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const TYPES = new Set(['choice', 'multi', 'short', 'open', 'flash', 'tf', 'match', 'fill', 'order']);
const LEVELS = new Set(['basic', 'practice', 'exam']);
const FORMATS = new Set(['plain', 'rich']);
const SUBJECT_ID = /^[a-z0-9][a-z0-9_-]*$/i;

export const choiceText = (c: BankChoice) => (typeof c === 'string' ? c : c.text ?? '');
export const choiceImage = (c: BankChoice) => (typeof c === 'string' ? undefined : c.image);

/**
 * Validate a question bank. `files` is the set of paths present in the zip, used to
 * check that every image/audio file exists. Errors are Thai and point at the question id.
 */
export function validateBank(raw: unknown, files: Set<string>): { bank: BankFile | null; errors: string[] } {
  const errors: string[] = [];
  const err = (path: string, msg: string) => errors.length < 50 && errors.push(`${path}: ${msg}`);
  const file = (at: string, kind: string, v: unknown) => {
    if (v === undefined || v === null || v === '') return;
    if (typeof v !== 'string' || !files.has(v)) err(at, `ไม่พบไฟล์${kind} "${v}"`);
  };
  if (!isObj(raw)) return { bank: null, errors: ['ไฟล์ไม่ใช่ JSON object'] };
  if (raw.format !== 'examprep-questions') err('format', 'ต้องเป็น "examprep-questions"');
  if (![1, 1.1, 1.2, 1.3].includes(raw.version as number)) err('version', 'รองรับเวอร์ชัน 1, 1.1, 1.2 และ 1.3');
  if (raw.textFormat !== undefined && !FORMATS.has(raw.textFormat as string)) err('textFormat', 'ต้องเป็น "plain" หรือ "rich"');
  if (raw.subjects !== undefined) {
    if (!Array.isArray(raw.subjects)) err('subjects', 'ต้องเป็นรายการ');
    else raw.subjects.forEach((s, i) => {
      if (!isObj(s) || typeof s.id !== 'string' || typeof s.name !== 'string') err(`subjects[${i}]`, 'ต้องมี id และ name');
    });
  }

  const exams = Array.isArray(raw.exams) ? raw.exams : [];
  if (!exams.length) err('exams', 'ต้องมีอย่างน้อย 1 ชุด');
  const examIds = new Set<string>();
  exams.forEach((e, i) => {
    if (!isObj(e) || typeof e.id !== 'string' || typeof e.title !== 'string') return err(`exams[${i}]`, 'ต้องมี id และ title');
    if (examIds.has(e.id)) err(`exams[${i}].id`, `ซ้ำ "${e.id}"`);
    examIds.add(e.id);
    if (e.source !== undefined && !isObj(e.source)) err(`exams[${i}].source`, 'ต้องเป็น object');
    if (e.level !== undefined && !LEVELS.has(e.level as string)) err(`exams[${i}].level`, 'ต้องเป็น "basic", "practice" หรือ "exam"');
    if (e.chapter !== undefined && (typeof e.chapter !== 'string' || !e.chapter)) err(`exams[${i}].chapter`, 'ต้องเป็น id ของบท');
  });

  const lessons = Array.isArray(raw.lessons) ? raw.lessons : [];
  if (raw.lessons !== undefined && !Array.isArray(raw.lessons)) err('lessons', 'ต้องเป็นรายการ');
  const lessonIds = new Set<string>();
  lessons.forEach((l, i) => {
    if (!isObj(l) || typeof l.id !== 'string' || typeof l.chapter !== 'string' || typeof l.title !== 'string') {
      return err(`lessons[${i}]`, 'ต้องมี id, chapter และ title');
    }
    const at = `บทเรียน ${l.id}`;
    if (lessonIds.has(l.id)) err(at, 'id ซ้ำ');
    lessonIds.add(l.id);
    if (typeof l.subject !== 'string' || !SUBJECT_ID.test(l.subject)) err(at, `วิชา "${l.subject}" ไม่ถูกต้อง`);
    if (!Array.isArray(l.cards) || !l.cards.length) return err(at, 'ต้องมีการ์ดสรุปอย่างน้อย 1 ใบ');
    l.cards.forEach((c, j) => {
      if (!isObj(c) || typeof c.text !== 'string') return err(`${at} การ์ดที่ ${j + 1}`, 'ต้องมี text');
      file(`${at} การ์ดที่ ${j + 1}`, 'รูป', c.image);
    });
  });

  const passages = Array.isArray(raw.passages) ? raw.passages : [];
  const passageIds = new Set<string>();
  passages.forEach((p, i) => {
    if (!isObj(p) || typeof p.id !== 'string') return err(`passages[${i}]`, 'ต้องมี id');
    const at = `passage ${p.id}`;
    if (passageIds.has(p.id)) err(at, 'id ซ้ำ');
    passageIds.add(p.id);
    if (!examIds.has(p.exam as string)) err(at, `ไม่พบชุด "${p.exam}"`);
    file(at, 'รูป', p.image);
    file(at, 'เสียง', p.audio);
  });

  const questions = Array.isArray(raw.questions) ? raw.questions : [];
  if (!questions.length && !lessons.length) err('questions', 'ต้องมีอย่างน้อย 1 ข้อ หรือบทเรียนสรุป');
  const qIds = new Set<string>();
  const examNo = new Set<string>();
  questions.forEach((q, i) => {
    if (!isObj(q) || typeof q.id !== 'string') return err(`questions[${i}]`, 'ต้องมี id');
    const at = `ข้อ ${q.id}`;
    if (qIds.has(q.id)) err(at, 'id ซ้ำ');
    qIds.add(q.id);
    if (!examIds.has(q.exam as string)) err(at, `ไม่พบชุด "${q.exam}"`);
    if (typeof q.subject !== 'string' || !SUBJECT_ID.test(q.subject)) err(at, `วิชา "${q.subject}" ต้องเป็นตัวอักษรอังกฤษ/ตัวเลข เช่น math, chemistry`);
    if (!Number.isInteger(q.no) || (q.no as number) < 1) err(at, 'no ต้องเป็นเลขข้อ 1 ขึ้นไป');
    const key = `${q.exam}:${q.no}`;
    if (examNo.has(key)) err(at, `เลขข้อ ${q.no} ซ้ำในชุด ${q.exam}`);
    examNo.add(key);
    if (typeof q.text !== 'string') err(at, 'ต้องมีโจทย์ (text)');
    if (q.passage && !passageIds.has(q.passage as string)) err(at, `ไม่พบบทอ่าน "${q.passage}"`);
    if (q.format !== undefined && !FORMATS.has(q.format as string)) err(at, 'format ต้องเป็น "plain" หรือ "rich"');
    if (q.points !== undefined && (typeof q.points !== 'number' || q.points < 0)) err(at, 'points ต้องเป็นตัวเลข 0 ขึ้นไป');
    if (q.tags !== undefined && (!Array.isArray(q.tags) || q.tags.some((t) => typeof t !== 'string'))) err(at, 'tags ต้องเป็นรายการข้อความ');
    file(at, 'รูป', q.image);
    file(at, 'เสียง', q.audio);
    if (!TYPES.has(q.type as string)) return err(at, `ไม่รู้จักประเภท "${q.type}"`);
    if (q.type === 'choice' || q.type === 'multi') {
      const choices = Array.isArray(q.choices) ? q.choices : [];
      const n = choices.length;
      if (n < 2) err(at, 'ข้อปรนัยต้องมีตัวเลือกอย่างน้อย 2 ตัว');
      choices.forEach((c, j) => {
        if (typeof c === 'string') return;
        if (!isObj(c) || (typeof c.text !== 'string' && typeof c.image !== 'string')) return err(at, `ตัวเลือกที่ ${j + 1} ต้องเป็นข้อความ หรือ { text, image }`);
        file(`${at} ตัวเลือกที่ ${j + 1}`, 'รูป', c.image);
      });
      const inRange = (a: unknown) => Number.isInteger(a) && (a as number) >= 1 && (a as number) <= n;
      if (q.answer !== null) {
        if (q.type === 'choice' && !inRange(q.answer)) err(at, `คำตอบ ${q.answer} ไม่อยู่ในตัวเลือก 1–${n}`);
        if (q.type === 'multi' && (!Array.isArray(q.answer) || !q.answer.length || !q.answer.every(inRange))) {
          err(at, `คำตอบต้องเป็นรายการเลขตัวเลือก 1–${n} เช่น [1, 3]`);
        }
      }
    }
    const strList = (v: unknown) => Array.isArray(v) && v.every((x) => typeof x === 'string' && x.trim() !== '');
    if (q.type === 'flash' && (typeof q.back !== 'string' || !q.back.trim())) err(at, 'บัตรคำต้องมีด้านหลัง (back)');
    if (q.type === 'tf' && typeof q.answer !== 'boolean') err(at, 'ข้อถูก/ผิดต้องมีคำตอบ true หรือ false');
    if (q.type === 'match') {
      const pairs = Array.isArray(q.pairs) ? q.pairs : [];
      if (pairs.length < 2 || pairs.length > 6) err(at, 'จับคู่ต้องมี 2–6 คู่ (pairs)');
      if (pairs.some((p) => !isObj(p) || typeof p.left !== 'string' || typeof p.right !== 'string' || !p.left.trim() || !p.right.trim())) {
        err(at, 'แต่ละคู่ต้องเป็น { "left": "...", "right": "..." }');
      }
    }
    if (q.type === 'fill') {
      const blanks = typeof q.text === 'string' ? q.text.split('___').length - 1 : 0;
      if (!blanks) err(at, 'ข้อเติมคำต้องมีช่องว่าง ___ ในโจทย์');
      else if (!strList(q.answer) || (q.answer as string[]).length !== blanks) err(at, `คำตอบต้องเป็นรายการคำ ${blanks} คำ ตามจำนวนช่อง ___`);
      if (q.bank !== undefined && !strList(q.bank)) err(at, 'bank ต้องเป็นรายการคำ');
    }
    if (q.type === 'order' && (!strList(q.items) || (q.items as string[]).length < 2 || (q.items as string[]).length > 8)) {
      err(at, 'ข้อเรียงลำดับต้องมี items 2–8 รายการ เรียงตามลำดับที่ถูก');
    }
  });

  return { bank: errors.length ? null : (raw as unknown as BankFile), errors };
}
