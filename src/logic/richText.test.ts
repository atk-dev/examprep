import { describe, expect, it } from 'vitest';
import { hasMath, latexToPlain, normAnswer, parseRich, parseText, richToPlain } from './richText';

describe('rich text', () => {
  it('plain text passes through', () => {
    expect(parseRich('ข้อใดถูกต้อง')).toEqual([{ t: 'text', v: 'ข้อใดถูกต้อง' }]);
  });
  it('bold, underline, italic and math', () => {
    expect(parseRich('คำว่า __ไป__ เป็น **กริยา** และ $\\frac{3}{4}$ *ครับ*')).toEqual([
      { t: 'text', v: 'คำว่า ' },
      { t: 'u', c: [{ t: 'text', v: 'ไป' }] },
      { t: 'text', v: ' เป็น ' },
      { t: 'b', c: [{ t: 'text', v: 'กริยา' }] },
      { t: 'text', v: ' และ ' },
      { t: 'math', v: '\\frac{3}{4}' },
      { t: 'text', v: ' ' },
      { t: 'i', c: [{ t: 'text', v: 'ครับ' }] },
    ]);
  });
  it('nests marks and keeps unmatched markers as text', () => {
    expect(parseRich('**ตัวหนา __ขีดเส้น__**')).toEqual([{ t: 'b', c: [{ t: 'text', v: 'ตัวหนา ' }, { t: 'u', c: [{ t: 'text', v: 'ขีดเส้น' }] }] }]);
    expect(parseRich('2 * 3 = 6')).toEqual([{ t: 'text', v: '2 * 3 = 6' }]);
    expect(parseRich('ราคา $5')).toEqual([{ t: 'text', v: 'ราคา $5' }]);
  });
  it('escapes', () => {
    expect(parseRich('\\$5 และ \\$6')).toEqual([{ t: 'text', v: '$5 และ $6' }]);
    expect(richToPlain(parseRich('a __b__ $x^2$'))).toBe('a b x²');
  });
  it('detects math', () => {
    expect(hasMath(parseRich('**$x$**'))).toBe(true);
    expect(hasMath(parseRich('ไม่มีสูตร'))).toBe(false);
  });
});

describe('fractions', () => {
  const math = (s: string) => parseText(s).filter((t) => t.t === 'math').map((t) => (t as { v: string }).v);
  it('draws plain-text fractions, mixed numbers and ½ as fractions', () => {
    expect(math('ข้อใดมีค่าเท่ากับ 3/4')).toEqual(['\\frac{3}{4}']);
    expect(math('2 1/3 + 1 / 6 = ?')).toEqual(['2\\frac{1}{3}', '\\frac{1}{6}']);
    expect(math('ครึ่งหนึ่ง ½ และ 1¾')).toEqual(['\\frac{1}{2}', '1\\frac{3}{4}']);
    expect(parseText('ได้ 3/4 ของถัง')).toEqual([{ t: 'text', v: 'ได้ ' }, { t: 'math', v: '\\frac{3}{4}' }, { t: 'text', v: ' ของถัง' }]);
  });
  it('leaves dates, long numbers, decimals and word slashes alone', () => {
    expect(math('สอบวันที่ 27/3/2570')).toEqual([]);
    expect(math('ปีการศึกษา 2569/70')).toEqual([]);
    expect(math('80 กม./ชม.')).toEqual([]);
    expect(math('1.5/2')).toEqual([]);
    expect(math('หาร 3/0')).toEqual([]);
  });
  it('an improper fraction after a number is not a mixed number', () => {
    expect(parseText('ข้อ 5 7/4')).toEqual([{ t: 'text', v: 'ข้อ 5 ' }, { t: 'math', v: '\\frac{7}{4}' }]);
  });
  it('slashes inside $…$ become fractions', () => {
    expect(parseRich('$x/2 + 3/4$')).toEqual([{ t: 'math', v: '\\frac{x}{2} + \\frac{3}{4}' }]);
    expect(parseRich('$\\frac{1}{2}$')).toEqual([{ t: 'math', v: '\\frac{1}{2}' }]);
  });
  it('reads LaTeX back as text and compares typed answers', () => {
    expect(latexToPlain('2\\frac{1}{3} \\times \\frac{x+1}{4}')).toBe('2 1/3 × (x+1)/4');
    expect(latexToPlain('\\sqrt{16} \\le 5^2')).toBe('√16 ≤ 5²');
    expect(normAnswer('$\\frac{3}{4}$')).toBe(normAnswer('3/4'));
    expect(normAnswer('¾')).toBe('3/4');
    expect(latexToPlain('\\frac12 + \\dfrac{3}4')).toBe('1/2 + 3/4');
    expect(normAnswer('2 1/2')).toBe(normAnswer('$2\\frac{1}{2}$'));
  });
});
