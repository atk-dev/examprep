import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { strToU8, zipSync } from 'fflate';
import { ExamDB } from '../db/db';
import { applyBank, readBank } from './importBank';
import { buildPath } from '../logic/path';
import { removeAutoExercises } from '../logic/autoExercises';
import type { Question } from '../types';

// Invented content in the 1.3 shape: one quick set of each style for chapter sci-01.
function bank13(over: (b: Record<string, unknown>) => void = () => {}) {
  const q = (id: string, no: number, rest: Record<string, unknown>) => ({ id, exam: 'sci-01-quick', subject: 'science', no, ...rest });
  const b = {
    format: 'examprep-questions', version: 1.3,
    exams: [
      { id: 'sci-01', title: 'วิทย์ บทที่ 1 สิ่งมีชีวิต' },
      { id: 'sci-01-quick', title: 'แบบฝึกสิ่งมีชีวิต', chapter: 'sci-01', level: 'basic' },
    ],
    questions: [
      q('f1', 1, { type: 'flash', text: 'สัตว์เลือดอุ่น', back: 'รักษาอุณหภูมิร่างกายได้คงที่', answer: null }),
      q('t1', 2, { type: 'tf', text: 'ปลาวาฬหายใจด้วยเหงือก', answer: false, solution: 'ปลาวาฬหายใจด้วยปอด' }),
      q('m1', 3, { type: 'match', text: 'จับคู่สัตว์กับกลุ่ม', pairs: [{ left: 'กบ', right: 'สัตว์ครึ่งบกครึ่งน้ำ' }, { left: 'งู', right: 'สัตว์เลื้อยคลาน' }, { left: 'แมว', right: 'สัตว์เลี้ยงลูกด้วยนม' }], answer: null }),
      q('x1', 4, { type: 'fill', text: 'พืชสร้างอาหารด้วยกระบวนการ ___ โดยใช้แสงและ ___', answer: ['สังเคราะห์ด้วยแสง', 'คลอโรฟิลล์'], bank: ['การหายใจ'] }),
      q('o1', 5, { type: 'order', text: 'เรียงวัฏจักรชีวิตของผีเสื้อ', items: ['ไข่', 'หนอน', 'ดักแด้', 'ผีเสื้อ'], answer: null }),
      { id: 'c1', exam: 'sci-01', subject: 'science', no: 1, type: 'choice', text: 'สัตว์ชนิดใดเป็นสัตว์เลี้ยงลูกด้วยนม', choices: ['ปลาฉลาม', 'ค้างคาว', 'นกเพนกวิน', 'จระเข้'], answer: 2 },
    ],
  };
  over(b);
  return zipSync({ 'examprep-questions.json': strToU8(JSON.stringify(b)) });
}
const qs = (b: Record<string, unknown>) => b.questions as Record<string, unknown>[];

describe('question bank 1.3', () => {
  it('reads every quick type', () => {
    const r = readBank(bank13());
    expect(r.errors).toEqual([]);
  });

  it('checks each type has what it needs', () => {
    const e = readBank(bank13((b) => {
      delete qs(b)[0].back;
      qs(b)[1].answer = 'false';
      qs(b)[2].pairs = [{ left: 'กบ' }];
      qs(b)[3].answer = ['สังเคราะห์ด้วยแสง'];
      qs(b)[4].items = ['ไข่'];
    })).errors.join('\n');
    expect(e).toMatch(/บัตรคำต้องมีด้านหลัง/);
    expect(e).toMatch(/true หรือ false/);
    expect(e).toMatch(/2–6 คู่/);
    expect(e).toMatch(/คำตอบต้องเป็นรายการคำ 2 คำ/);
    expect(e).toMatch(/items 2–8 รายการ/);
    const noBlank = readBank(bank13((b) => { qs(b)[3].text = 'ไม่มีช่อง'; })).errors.join('\n');
    expect(noBlank).toMatch(/ต้องมีช่องว่าง ___/);
    expect(readBank(bank13((b) => { b.version = 1.4; })).errors.join('\n')).toMatch(/รองรับเวอร์ชัน/);
  });

  it('import keeps the new fields and the path puts quick sets first', async () => {
    const db = new ExamDB('v13');
    await applyBank(db, readBank(bank13()));
    const rows = await db.questions.where('setKey').equals('sci-01-quick').sortBy('no');
    expect(rows.map((r) => r.type)).toEqual(['flash', 'tf', 'match', 'fill', 'order']);
    expect(rows[0].back).toBe('รักษาอุณหภูมิร่างกายได้คงที่');
    expect(rows[1].answer).toBe(false);
    expect(rows[2].pairs).toHaveLength(3);
    expect(rows[3]).toMatchObject({ answer: ['สังเคราะห์ด้วยแสง', 'คลอโรฟิลล์'], bank: ['การหายใจ'] });
    expect(rows[4].items).toEqual(['ไข่', 'หนอน', 'ดักแด้', 'ผีเสื้อ']);

    const topics = await db.topics.toArray();
    const all = await db.questions.toArray();
    const byTopic = new Map<number, Map<number, Question>>();
    for (const q of all) {
      const t = topics.find((x) => x.key === q.setKey)!;
      if (!byTopic.has(t.id!)) byTopic.set(t.id!, new Map());
      byTopic.get(t.id!)!.set(q.no, q);
    }
    const [unit] = buildPath({ topics, questionsByTopic: byTopic, statesByTopic: new Map(), lessons: [], results: new Map() });
    // only the bank's own quick items, one step per style, easy styles first, then the book question
    expect(unit.steps.map((s) => s.style ?? s.kind)).toEqual(['flash', 'match', 'tf', 'fill', 'order', 'practice']);
    expect(unit.steps.map((s) => s.title).slice(0, 3)).toEqual(['บัตรคำ', 'จับคู่', 'ถูกหรือผิด']);
  });
});

describe('exam-derived exercises are gone', () => {
  it('removeAutoExercises drops the made-up sets and their review marks, keeps real ones and attempts', async () => {
    const db = new ExamDB('noauto');
    const sid = await db.subjects.add({ key: 'thai', name: 'ไทย', color: '#000', order: 0 });
    const ch = await db.topics.add({ subjectId: sid, key: 'ch', kind: 'extra', name: 'บท', order: 0, problemCount: 1, summaryRead: false });
    const auto = await db.topics.add({ subjectId: sid, key: 'ch-auto', kind: 'extra', name: 'แบบฝึกง่าย', order: 1, problemCount: 1, summaryRead: false, chapterKey: 'ch', level: 'basic' });
    await db.questions.bulkPut([
      { key: 'ch:1', setKey: 'ch', no: 1, type: 'choice', text: 'ข้อใดถูก', choices: ['ก', 'ข'], answer: 1 },
      { key: 'ch-auto:1', setKey: 'ch-auto', no: 1, type: 'flash', text: 'ข้อใดถูก', back: 'ก', answer: null },
    ]);
    await db.problemStates.bulkPut([
      { key: `${ch}:1`, topicId: ch, problemNo: 1, status: 'wrong', attempts: 1, lastDate: '2026-12-01', nextReview: '2026-12-02', streak: 0 } as never,
      { key: `${auto}:1`, topicId: auto, problemNo: 1, status: 'wrong', attempts: 1, lastDate: '2026-12-01', nextReview: '2026-12-02', streak: 0 } as never,
    ]);
    await db.attempts.add({ topicId: auto, problemNo: 1, date: '2026-12-01', result: 'wrong', createdAt: 1 } as never);
    await db.lessonResults.bulkPut([
      { key: 'ch:basic-ch-auto-flash-0', stars: 3, correct: 1, total: 1, xp: 10, completedAt: 1 },
      { key: 'ch:practice-1', stars: 2, correct: 1, total: 1, xp: 10, completedAt: 2 },
    ]);
    await removeAutoExercises(db);
    expect((await db.topics.toArray()).map((t) => t.key)).toEqual(['ch']);
    expect((await db.questions.toArray()).map((q) => q.key)).toEqual(['ch:1']);
    expect((await db.problemStates.toArray()).map((s) => s.topicId)).toEqual([ch]);
    expect((await db.lessonResults.toArray()).map((r) => r.key)).toEqual(['ch:practice-1']);
    expect(await db.attempts.count()).toBe(1);
    await removeAutoExercises(db); // nothing left to do, and no error
  });

  it('importing a bank no longer adds exercises of its own', async () => {
    const db = new ExamDB('v13-noauto');
    await applyBank(db, readBank(bank13()));
    expect((await db.topics.toArray()).some((t) => t.key?.endsWith('-auto'))).toBe(false);
  });
});
