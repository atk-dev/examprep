/**
 * Finds math that is likely wrong in a question bank:
 *  - "$" not paired up, or LaTeX that KaTeX cannot read (when a parser is given)
 *  - LaTeX commands in a question marked plain (they would show as raw "\frac")
 *  - worked arithmetic that doesn't hold: "3/4 + 1/8 = 5/8"
 *  - answer keys that disagree with the arithmetic: "2 1/2 × 4 = ?" keyed to "8"
 * Only plain arithmetic is checked (numbers, fractions, + − × ÷, brackets, powers);
 * anything with letters or units is left alone.
 */
import { parseText, richToPlain, type RichToken } from './richText';

export interface MathIssue {
  where: string;
  message: string;
}
interface CheckQuestion {
  id?: string;
  no?: number;
  type?: string;
  text: string;
  format?: 'plain' | 'rich';
  choices?: unknown[];
  answer?: unknown;
  solution?: string;
  back?: string;
}

type Parse = (tex: string) => void;

/** Exact-enough value of plain arithmetic, or null if it isn't plain arithmetic. */
export function evaluate(expr: string): number | null {
  const src = expr
    .replace(/[−–]/g, '-')
    .replace(/[×xX*·]/g, '×')
    .replace(/[÷:]/g, '÷')
    .replace(/(\d),(?=\d{3}(?!\d))/g, '$1')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .trim();
  if (!src || /[^\d.\s+\-×÷/()^]/.test(src) || !/\d/.test(src)) return null;
  const toks = src.match(/\d+(?:\.\d+)?|[+\-×÷/()^]|\s+/g);
  if (!toks || toks.join('') !== src) return null;
  // mixed numbers: "2 1/3" → (2 + 1/3)
  const t: string[] = [];
  for (let i = 0; i < toks.length; i++) {
    const a = toks[i];
    if (/^\s+$/.test(a)) {
      const [p, n1, sl, n2] = [t[t.length - 1], toks[i + 1], toks[i + 2], toks[i + 3]];
      if (/^\d+$/.test(p ?? '') && /^\d+$/.test(n1 ?? '') && sl === '/' && /^\d+$/.test(n2 ?? '') && t[t.length - 2] !== '/' && Number(n1) < Number(n2)) {
        t.pop();
        t.push('(', p, '+', n1, '/', n2, ')');
        i += 3;
      }
      continue;
    }
    t.push(a);
  }
  let pos = 0;
  const peek = () => t[pos];
  const num = (): number | null => {
    const s = t[pos];
    if (s === '(') {
      pos++;
      const v = sum();
      if (t[pos] !== ')') return null;
      pos++;
      return v;
    }
    if (s === '-') {
      pos++;
      const v = power();
      return v === null ? null : -v;
    }
    if (s && /^\d/.test(s)) {
      pos++;
      return Number(s);
    }
    return null;
  };
  const power = (): number | null => {
    const b = num();
    if (b === null) return null;
    if (peek() === '^') {
      pos++;
      const e = power();
      return e === null ? null : b ** e;
    }
    return b;
  };
  const product = (): number | null => {
    let v = power();
    while (v !== null && (peek() === '×' || peek() === '÷' || peek() === '/')) {
      const op = t[pos++];
      const r = power();
      if (r === null) return null;
      if (op !== '×' && r === 0) return null;
      v = op === '×' ? v * r : v / r;
    }
    return v;
  };
  const sum = (): number | null => {
    let v = product();
    while (v !== null && (peek() === '+' || peek() === '-')) {
      const op = t[pos++];
      const r = product();
      if (r === null) return null;
      v = op === '+' ? v + r : v - r;
    }
    return v;
  };
  const v = sum();
  return v !== null && pos === t.length && Number.isFinite(v) ? v : null;
}

const same = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
const show = (v: number) => (Number.isInteger(v) ? String(v) : String(Math.round(v * 1e6) / 1e6));

/** Plain reading of question text, with fractions as "a/b" and LaTeX symbols as × ÷ ². */
const plain = (text: string, format?: 'plain' | 'rich') => richToPlain(parseText(text, format));

/** Pieces of text made only of arithmetic and "=". */
const RUN = /[\d(][\d\s.,+\-−–×xX*·÷/()²³^]*(?:=[\d\s.,+\-−–×xX*·÷/()²³^]*)+/g;

export function checkEquations(text: string, format?: 'plain' | 'rich'): string[] {
  const out: string[] = [];
  for (const line of plain(text, format).split('\n')) {
    for (const m of line.matchAll(RUN)) {
      // a letter right before or after means algebra or units ("2x = 6", "5 cm = 50 mm")
      const before = line[m.index! - 1] ?? '';
      const after = line[m.index! + m[0].length] ?? '';
      if (/[a-zA-Z฀-๿%°]/.test(after) && /[\d)]\s*$/.test(m[0])) continue;
      if (/[a-zA-Z]/.test(before)) continue;
      const sides = m[0].split('=').map((s) => s.trim());
      if (sides.some((s) => !s)) continue;
      const vals = sides.map(evaluate);
      if (vals.some((v) => v === null)) continue;
      const first = vals[0]!;
      const bad = vals.findIndex((v) => !same(v!, first));
      if (bad > 0) out.push(`${m[0].trim()} ไม่เท่ากัน (${sides[0]} = ${show(first)} แต่ ${sides[bad]} = ${show(vals[bad]!)})`);
    }
  }
  return out;
}

/** "2 1/2 × 4 = ?" / "3/4 + 1/8 มีค่าเท่าใด" / "1 - 3/8 เท่ากับ" → the value asked for, or null. */
export function askedValue(text: string, format?: 'plain' | 'rich'): number | null {
  const p = plain(text, format);
  const m =
    p.match(/([\d(][\d\s.,+\-−–×xX*·÷/()²³^]*[+\-−–×xX*·÷/^²³][\d\s.,+\-−–×xX*·÷/()²³^]*?)\s*=\s*(?:\?|…|\.{3}|_{2,}|$|\s*\(?\s*\)?\s*$)/m) ??
    p.match(/([\d(][\d\s.,+\-−–×xX*·÷/()²³^]*[+\-−–×xX*·÷/^²³][\d\s.,+\-−–×xX*·÷/()²³^]*)\s*(?:มีค่า|เท่ากับ|ได้ผลลัพธ์|คิดเป็น)\s*(?:(?:เท่า)?(?:ใด|ไร)|\??\s*$)/m);
  if (!m) return null;
  return evaluate(m[1]);
}

function choiceStr(c: unknown): string {
  if (typeof c === 'string') return c;
  if (c && typeof c === 'object' && 'text' in c && typeof (c as { text: unknown }).text === 'string') return (c as { text: string }).text;
  return '';
}

export function checkMathQuestion(q: CheckQuestion, parse?: Parse): MathIssue[] {
  const issues: MathIssue[] = [];
  const where = `${q.id ?? ''}${q.no !== undefined ? ` (ข้อ ${q.no})` : ''}`.trim();
  const add = (part: string, message: string) => issues.push({ where: `${where} ${part}`.trim(), message });
  const fields: [string, string][] = [['โจทย์', q.text], ['เฉลย', q.solution ?? ''], ['ด้านหลัง', q.back ?? '']];
  (q.choices ?? []).forEach((c, i) => fields.push([`ตัวเลือก ${i + 1}`, choiceStr(c)]));

  for (const [part, text] of fields) {
    if (!text) continue;
    if (q.format === 'rich') {
      const dollars = (text.match(/(?<!\\)\$/g) ?? []).length;
      if (dollars % 2) add(part, 'เครื่องหมาย $ ไม่ครบคู่ สูตรจะแสดงไม่ถูก');
      if (parse) {
        for (const tex of mathOf(text)) {
          try {
            parse(tex);
          } catch (e) {
            add(part, `สูตรอ่านไม่ได้: $${tex}$ (${String((e as Error).message).replace(/^KaTeX parse error: /, '').slice(0, 80)})`);
          }
        }
      }
    } else if (/\\(?:d?frac|times|div|sqrt|cdot|le|ge|neq)\b|\^\{/.test(text)) {
      add(part, 'มีสูตร LaTeX แต่ข้อนี้ไม่ได้ตั้ง format: "rich" จะเห็นเป็น \\frac ดิบๆ');
    }
    for (const e of checkEquations(text, q.format)) add(part, `สมการอาจผิด: ${e}`);
  }

  // the key should agree with the arithmetic the question asks for
  const asked = askedValue(q.text, q.format);
  if (asked !== null) {
    if (q.type === 'choice' && typeof q.answer === 'number' && q.choices) {
      const vals = q.choices.map((c) => evaluate(plain(choiceStr(c), q.format)));
      const keyed = vals[q.answer - 1];
      const right = vals.findIndex((v) => v !== null && same(v, asked));
      if (keyed !== null && keyed !== undefined && !same(keyed, asked)) {
        add('เฉลย', `คำนวณได้ ${show(asked)} แต่เฉลยข้อ ${q.answer}${right >= 0 ? ` (ข้อที่ได้ ${show(asked)} คือข้อ ${right + 1})` : ''}`);
      }
    } else if (q.type === 'short' && typeof q.answer === 'string') {
      const keyed = evaluate(plain(q.answer, q.format));
      if (keyed !== null && !same(keyed, asked)) add('เฉลย', `คำนวณได้ ${show(asked)} แต่เฉลยคือ ${q.answer}`);
    }
  }
  return issues;
}

const mathOf = (text: string) => {
  const out: string[] = [];
  const walk = (ts: RichToken[]) => ts.forEach((t) => (t.t === 'math' ? out.push(t.v) : t.t !== 'text' && walk(t.c)));
  walk(parseText(text, 'rich'));
  return out;
};

