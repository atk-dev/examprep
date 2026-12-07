import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { strToU8, zipSync } from 'fflate';
import { ExamDB } from '../db/db';
import { applyBank, readBank } from './importBank';
import { buildPath } from '../logic/path';
import { ensureAutoExercises, makeAutoExercises } from '../logic/autoExercises';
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
    // the one book question yields a card and a true/false item of its own
    expect(unit.steps.map((s) => s.style ?? s.kind)).toEqual(['flash', 'flash', 'match', 'tf', 'tf', 'fill', 'order', 'practice']);
    expect(unit.steps.map((s) => s.title).slice(0, 3)).toEqual(['บัตรคำ 1', 'บัตรคำ 2', 'จับคู่']);
  });
});

const book = (no: number, text: string, choices: string[], answer: number, extra: Partial<Question> = {}): Question =>
  ({ key: `ch:${no}`, setKey: 'ch', no, type: 'choice', text, choices, answer, ...extra });

describe('auto-made quick exercises', () => {
  const chapter: Question[] = [
    book(1, 'เมืองหลวงของประเทศไทยคือ', ['เชียงใหม่', 'กรุงเทพมหานคร', 'ขอนแก่น', 'ภูเก็ต'], 2),
    book(2, 'ข้อใดเป็นจำนวนเฉพาะ', ['4', '6', '7', '9'], 3),
    book(3, 'น้ำแข็งละลายเป็นการเปลี่ยนแปลงแบบใด', ['ทางกายภาพ', 'ทางเคมี', 'ถูกทุกข้อ', 'ผิดทุกข้อ'], 1),
    book(4, 'พิจารณารูปต่อไปนี้ แล้วตอบคำถาม', ['ก', 'ข', 'ค', 'ง'], 1),
    book(5, 'ข้อใดถูกต้อง', ['ก', 'ข', 'ค', 'ถูกทุกข้อ'], 4),
    book(6, 'สัตว์ที่มีกระดูกสันหลังคือ', ['ไส้เดือน', 'แมงมุม', 'ปลา', 'หอย'], 3, { image: 'figures/x.png' }),
    book(7, 'พระอาทิตย์ขึ้นทางทิศใด', ['ทิศเหนือ', 'ทิศใต้', 'ทิศตะวันออก', 'ทิศตะวันตก'], 3),
    { key: 'ch:8', setKey: 'ch', no: 8, type: 'short', text: 'ผลบวกของ 25 กับ 17', answer: '42' },
  ];

  it('uses only short, self-contained questions and skips "all of the above" answers', () => {
    const made = makeAutoExercises('ch', chapter);
    const flash = made.filter((q) => q.type === 'flash');
    expect(flash.map((q) => q.back)).toEqual(['กรุงเทพมหานคร', '7', 'ทางกายภาพ', 'ทิศตะวันออก', '42']);
    expect(made.every((q) => q.setKey === 'ch-auto' && q.key === `ch-auto:${q.no}` && q.tags?.includes('auto'))).toBe(true);
    expect(made.map((q) => q.no)).toEqual(made.map((_, i) => i + 1));
  });

  it('true/false alternates, and a false statement shows a wrong choice', () => {
    const tf = makeAutoExercises('ch', chapter).filter((q) => q.type === 'tf');
    expect(tf.map((q) => q.answer)).toEqual([true, false, true, false, true]);
    const f = tf[1];
    expect(f.text).toMatch(/^พระอาทิตย์|^น้ำแข็ง|^ข้อใด|^เมือง|^ผลบวก/);
    expect(f.solution).toMatch(/^คำตอบที่ถูกคือ/);
    // "ถูกทุกข้อ" is never shown as an answer
    expect(tf.some((q) => q.text.includes('ทุกข้อ'))).toBe(false);
  });

  it('matching groups 4 distinct answers', () => {
    const match = makeAutoExercises('ch', chapter).filter((q) => q.type === 'match');
    expect(match).toHaveLength(1);
    expect(match[0].pairs).toHaveLength(4);
    expect(new Set(match[0].pairs!.map((p) => p.right)).size).toBe(4);
  });

  it('is deterministic and capped', () => {
    const many = Array.from({ length: 40 }, (_, i) => book(i + 1, `โจทย์ทดลองข้อที่ ${i + 1}`, [`คำตอบ ${i}`, `ผิด ${i}`], 1));
    const a = makeAutoExercises('ch', many);
    expect(a).toEqual(makeAutoExercises('ch', [...many].reverse()));
    expect(a.filter((q) => q.type === 'flash')).toHaveLength(10);
    expect(a.filter((q) => q.type === 'tf')).toHaveLength(10);
    expect(a.filter((q) => q.type === 'match')).toHaveLength(3);
    // spread over the chapter, not just its first questions
    expect(a.find((q) => q.type === 'flash' && q.source === 'จากข้อ 37')).toBeTruthy();
  });

  it('ensureAutoExercises adds a basic set per chapter, writes only on change and cleans up', async () => {
    const db = new ExamDB('auto');
    const sid = await db.subjects.add({ key: 'thai', name: 'ไทย', color: '#000', order: 0 });
    await db.topics.add({ subjectId: sid, key: 'ch', kind: 'extra', name: 'บท', order: 0, problemCount: 8, summaryRead: false });
    await db.questions.bulkPut(chapter);
    await ensureAutoExercises(db);
    const t = (await db.topics.where('key').equals('ch-auto').first())!;
    expect(t).toMatchObject({ chapterKey: 'ch', level: 'basic', name: 'แบบฝึกง่าย', subjectId: sid });
    const n = await db.questions.where('setKey').equals('ch-auto').count();
    expect(t.problemCount).toBe(n);

    await ensureAutoExercises(db);
    expect(await db.topics.where('key').equals('ch-auto').count()).toBe(1);

    await db.questions.where('setKey').equals('ch').delete();
    await ensureAutoExercises(db);
    expect(await db.questions.where('setKey').equals('ch-auto').count()).toBe(0);
  });
});
