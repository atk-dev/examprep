import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { strToU8, zipSync } from 'fflate';
import { ExamDB } from '../db/db';
import planJson from '../../public/plans/teacher-m1-2570.json';
import type { PlanFile } from './planSchema';
import { applyPlan } from './importPlan';
import { applyBank, readBank } from './importBank';
import { buildPath } from '../logic/path';

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 7]);
// Invented content in the 1.2 shape: summary cards + a basic set for chapter prep-math-04.
function bank12(over: (b: Record<string, unknown>) => void = () => {}) {
  const b = {
    format: 'examprep-questions', version: 1.2, textFormat: 'rich',
    exams: [
      { id: 'prep-math-04', title: 'ข้อสอบวิชาคณิตศาสตร์ บทที่ 4 เศษส่วน' },
      { id: 'prep-math-04-basic', title: 'พื้นฐานเศษส่วน', chapter: 'prep-math-04', level: 'basic' },
    ],
    lessons: [{ id: 'sum-math-04', chapter: 'prep-math-04', subject: 'math', title: 'สรุปเศษส่วน', cards: [{ title: 'เศษส่วนคืออะไร', text: 'ส่วนหนึ่งของทั้งหมด $\\frac{1}{2}$', image: 'figures/pie.png' }, { text: 'เศษส่วนที่เท่ากัน' }] }],
    questions: [
      ...[1, 2, 3, 4, 5, 6, 7].map((no) => ({ id: `b${no}`, exam: 'prep-math-04-basic', subject: 'math', no, type: 'choice', text: `พื้นฐาน ${no}`, choices: ['ก', 'ข'], answer: 1 })),
      ...Array.from({ length: 15 }, (_, i) => ({ id: `e${i + 1}`, exam: 'prep-math-04', subject: 'math', no: i + 1, type: 'choice', text: `ข้อ ${i + 1}`, choices: ['1', '2', '3', '4'], answer: 2 })),
    ],
  };
  over(b);
  return zipSync({ 'examprep-questions.json': strToU8(JSON.stringify(b)), 'figures/pie.png': PNG });
}

describe('question bank 1.2', () => {
  it('reads lessons and basic sets', () => {
    const r = readBank(bank12());
    expect(r.errors).toEqual([]);
    expect(r.summary).toMatchObject({ lessons: 1, basic: 7, questions: 22, figures: 1 });
  });

  it('checks the new fields', () => {
    const e = readBank(bank12((b) => {
      (b.exams as Record<string, unknown>[])[1].level = 'hard';
      (b.lessons as Record<string, unknown>[])[0].cards = [];
    })).errors.join('\n');
    expect(e).toMatch(/exams\[1\]\.level: ต้องเป็น "basic", "practice" หรือ "exam"/);
    expect(e).toMatch(/ต้องมีการ์ดสรุปอย่างน้อย 1 ใบ/);
  });

  it('a summaries-only bank is valid', () => {
    const r = readBank(bank12((b) => { b.questions = []; b.exams = [(b.exams as unknown[])[0]]; }));
    expect(r.errors).toEqual([]);
  });

  it('import links the basic set to its chapter and builds the path easy-first', async () => {
    const db = new ExamDB('v12');
    await applyPlan(db, planJson as unknown as PlanFile);
    await applyBank(db, readBank(bank12()));
    const basic = (await db.topics.where('key').equals('prep-math-04-basic').first())!;
    expect(basic).toMatchObject({ chapterKey: 'prep-math-04', level: 'basic', problemCount: 7 });
    expect((await db.lessons.get('sum-math-04'))!.cards[0].format).toBe('rich');
    const topics = (await db.topics.toArray()).filter((t) => t.subjectId === basic.subjectId);
    const qs = await db.questions.toArray();
    const byTopic = new Map<number, Map<number, (typeof qs)[number]>>();
    for (const q of qs) {
      const t = topics.find((x) => x.key === q.setKey);
      if (!t) continue;
      if (!byTopic.has(t.id!)) byTopic.set(t.id!, new Map());
      byTopic.get(t.id!)!.set(q.no, q);
    }
    const units = buildPath({ topics, questionsByTopic: byTopic, statesByTopic: new Map(), lessons: await db.lessons.toArray(), results: new Map() });
    const ch4 = units.find((u) => u.chapterKey === 'prep-math-04')!;
    // auto-made cards and true/false (from ข้อ 10–15, the only texts long enough) come before the basic set
    expect(ch4.steps.map((s) => s.kind)).toEqual(['learn', 'basic', 'basic', 'basic', 'basic', 'practice', 'practice', 'practice', 'test']);
    expect(ch4.steps.slice(1, 5).map((s) => s.title)).toEqual(['บัตรคำ', 'ถูกหรือผิด', 'พื้นฐาน 1', 'พื้นฐาน 2']);
    expect(ch4.steps[3].id).toBe('basic-prep-math-04-basic-0');
    // the basic set is not a chapter of its own on the path
    expect(units.some((u) => u.chapterKey === 'prep-math-04-basic')).toBe(false);
    // chapters without questions in the app are a single "from the book" step
    expect(units.find((u) => u.chapterKey === 'prep-math-01')!.steps).toMatchObject([{ kind: 'book', size: 15 }]);
  });
});
