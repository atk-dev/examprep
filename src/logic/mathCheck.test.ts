import { describe, expect, it } from 'vitest';
import katex from 'katex';
import { askedValue, checkEquations, checkMathQuestion, evaluate } from './mathCheck';

const parse = (tex: string) => katex.renderToString(tex, { throwOnError: true });

describe('arithmetic', () => {
  it('evaluates fractions, mixed numbers, × ÷, brackets and powers', () => {
    expect(evaluate('3/4 + 1/8')).toBeCloseTo(0.875);
    expect(evaluate('2 1/2 × 4')).toBe(10);
    expect(evaluate('(12 - 4) ÷ 2²')).toBe(2);
    expect(evaluate('1,250 + 50')).toBe(1300);
    expect(evaluate('2x + 1')).toBeNull();
    expect(evaluate('5 ÷ 0')).toBeNull();
  });
  it('flags worked arithmetic that does not hold, in plain or LaTeX', () => {
    expect(checkEquations('3/4 + 1/8 = 7/8')).toEqual([]);
    expect(checkEquations('3/4 + 1/8 = 5/8')[0]).toMatch(/ไม่เท่ากัน/);
    expect(checkEquations('$\\frac{1}{2} \\times 6 = 4$', 'rich')[0]).toMatch(/= 3 แต่ 4 = 4/);
    expect(checkEquations('ดังนั้น 12 ÷ 3 = 4 และ 4 × 5 = 20 คน')).toEqual([]);
    expect(checkEquations('2x + 1 = 7 จะได้ x = 3')).toEqual([]);
    expect(checkEquations('1 m = 100 cm')).toEqual([]);
    expect(checkEquations('วันที่ 27/3/2570')).toEqual([]);
  });
  it('reads what a question asks for', () => {
    expect(askedValue('2 1/2 × 4 = ?')).toBe(10);
    expect(askedValue('$\\frac{3}{4} + \\frac{1}{8}$ มีค่าเท่าใด', 'rich')).toBeCloseTo(0.875);
    expect(askedValue('1 - 3/8 เท่ากับ')).toBeCloseTo(0.625);
    expect(askedValue('2/3 × 3/4 เท่ากับเท่าไร')).toBeCloseTo(0.5);
    expect(askedValue('แม่มีส้ม 12 ผล')).toBeNull();
    expect(askedValue('เศษส่วนใดเท่ากับ 2/4')).toBeNull();
  });
});

describe('question check', () => {
  it('a key that disagrees with the arithmetic', () => {
    const q = { id: 'm1', no: 4, type: 'choice', text: '$\\frac{3}{4} + \\frac{1}{8}$ มีค่าเท่าใด', format: 'rich' as const, choices: ['$\\frac{4}{12}$', '$\\frac{7}{8}$', '$\\frac{5}{8}$', '1'], answer: 3 };
    expect(checkMathQuestion(q).map((i) => i.message)).toEqual(['คำนวณได้ 0.875 แต่เฉลยข้อ 3 (ข้อที่ได้ 0.875 คือข้อ 2)']);
    expect(checkMathQuestion({ ...q, answer: 2 })).toEqual([]);
    expect(checkMathQuestion({ id: 's', type: 'short', text: '15 - 2 × 3 = ___', answer: '39' })[0].message).toMatch(/คำนวณได้ 9/);
  });
  it('broken LaTeX, unpaired $, and LaTeX in plain questions', () => {
    const m = (q: Parameters<typeof checkMathQuestion>[0]) => checkMathQuestion(q, parse).map((i) => i.message).join('\n');
    expect(m({ text: 'หา $\\frac{1}{2$ ของ 10', format: 'rich' })).toMatch(/สูตรอ่านไม่ได้/);
    expect(m({ text: 'ราคา $5 ต่อชิ้น และ $\\frac12$', format: 'rich' })).toMatch(/ไม่ครบคู่/);
    expect(m({ text: 'หา \\frac{1}{2} ของ 10' })).toMatch(/format: "rich"/);
    expect(m({ text: 'หา $\\frac{1}{2}$ ของ 10', format: 'rich' })).toBe('');
  });
});
