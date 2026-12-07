/**
 * Tiny markup for question text (bank `format: "rich"`):
 *   **bold**  __underline__  *italic*  $LaTeX math$   \$ = a literal dollar sign
 * Anything else is plain text; line breaks are kept by the renderer.
 */
export type RichToken =
  | { t: 'text'; v: string }
  | { t: 'math'; v: string }
  | { t: 'b' | 'u' | 'i'; c: RichToken[] };

const MARKS: { open: string; t: 'b' | 'u' | 'i' }[] = [
  { open: '**', t: 'b' },
  { open: '__', t: 'u' },
  { open: '*', t: 'i' },
];

export function parseRich(src: string): RichToken[] {
  const out: RichToken[] = [];
  let buf = '';
  const flush = () => {
    if (buf) out.push(...fractions(buf));
    buf = '';
  };
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (ch === '\\' && (src[i + 1] === '$' || src[i + 1] === '*' || src[i + 1] === '_')) {
      buf += src[i + 1];
      i += 2;
      continue;
    }
    if (ch === '$') {
      const end = findClose(src, '$', i + 1);
      if (end > i + 1 && !src.slice(i + 1, end).includes('\n')) {
        flush();
        out.push({ t: 'math', v: slashToFrac(src.slice(i + 1, end)) });
        i = end + 1;
        continue;
      }
    }
    const mark = MARKS.find((m) => src.startsWith(m.open, i));
    if (mark) {
      const end = findClose(src, mark.open, i + mark.open.length);
      if (end > i + mark.open.length) {
        flush();
        out.push({ t: mark.t, c: parseRich(src.slice(i + mark.open.length, end)) });
        i = end + mark.open.length;
        continue;
      }
    }
    buf += ch;
    i++;
  }
  flush();
  return out;
}

/** Index of the next unescaped `mark` at or after `from`, or -1. */
function findClose(src: string, mark: string, from: number): number {
  for (let j = from; j <= src.length - mark.length; j++) {
    if (src[j] === '\\') {
      j++;
      continue;
    }
    if (src.startsWith(mark, j)) {
      // "**" must not be mistaken for a closing "*"
      if (mark === '*' && src[j + 1] === '*') {
        j++;
        continue;
      }
      return j;
    }
  }
  return -1;
}

export const hasMath = (tokens: RichToken[]): boolean =>
  tokens.some((t) => t.t === 'math' || ('c' in t && hasMath(t.c)));

/** Plain-text version (for aria labels, previews and search). */
export const richToPlain = (tokens: RichToken[]): string =>
  tokens.map((t) => (t.t === 'text' ? t.v : t.t === 'math' ? latexToPlain(t.v) : richToPlain(t.c))).join('');

/** Plain text gets no markup, but its fractions are still drawn as fractions. */
export const parseText = (src: string, format?: 'plain' | 'rich'): RichToken[] => (format === 'rich' ? parseRich(src) : fractions(src));

const UNICODE_FRACTIONS: Record<string, string> = {
  '½': '1/2', '⅓': '1/3', '⅔': '2/3', '¼': '1/4', '¾': '3/4', '⅕': '1/5', '⅖': '2/5', '⅗': '3/5', '⅘': '4/5',
  '⅙': '1/6', '⅚': '5/6', '⅐': '1/7', '⅛': '1/8', '⅜': '3/8', '⅝': '5/8', '⅞': '7/8', '⅑': '1/9', '⅒': '1/10',
};
const UNI = Object.keys(UNICODE_FRACTIONS).join('');
/**
 * Fractions written in plain text: "3/4", "2 1/3" (mixed number), "-5/8", "½".
 * Not dates or codes such as "27/3/2570" or "1/2/3", not long numbers ("2569/70"),
 * and not slashes between words ("กม./ชม.").
 */
const FRACTION = new RegExp(
  `(?<![\\d/.,])(?:(\\d{1,3})\\s+)?(\\d{1,3})\\s*/\\s*(\\d{1,3})(?![\\d/.,]\\d|[\\d/])|(\\d{1,3})?([${UNI}])`,
  'gu',
);

export function fractions(text: string): RichToken[] {
  const out: RichToken[] = [];
  let last = 0;
  for (const m of text.matchAll(FRACTION)) {
    let whole: string | undefined, num: string, den: string;
    if (m[5]) {
      whole = m[4];
      [num, den] = UNICODE_FRACTIONS[m[5]].split('/');
    } else {
      [whole, num, den] = [m[1], m[2], m[3]];
    }
    // "3 1/2" is a mixed number only when the fraction is proper; "10 3/4" in a list stays two numbers otherwise
    if (whole && Number(num) >= Number(den)) {
      if (m[5]) continue;
      const lead = m[0].indexOf(m[2], m[1].length);
      out.push(...(m.index! + lead > last ? [{ t: 'text' as const, v: text.slice(last, m.index! + lead) }] : []));
      last = m.index! + lead;
      whole = undefined;
    }
    if (Number(den) === 0) continue;
    if (m.index! > last) out.push({ t: 'text', v: text.slice(last, m.index!) });
    out.push({ t: 'math', v: `${whole ?? ''}\\frac{${num}}{${den}}` });
    last = m.index! + m[0].length;
  }
  if (last < text.length) out.push({ t: 'text', v: text.slice(last) });
  return out.length ? out : text ? [{ t: 'text', v: text }] : [];
}

/** Inside $…$: a slash between two plain numbers or letters, "3/4" or "x/2", becomes \frac. */
export const slashToFrac = (tex: string) =>
  tex.replace(/(?<![\\\w.}])(\d+(?:\.\d+)?|[a-zA-Z])\s*\/\s*(\d+(?:\.\d+)?|[a-zA-Z])(?![\w.{])/g, '\\frac{$1}{$2}');

/** LaTeX → readable text, for screen readers, previews and comparing typed answers. */
export function latexToPlain(tex: string): string {
  // "\frac12" and "\frac{1}2" are the same as "\frac{1}{2}"
  let s = tex.replace(/\\([dt]?frac)\s*(\{[^{}]*\}|[\w.])\s*(\{[^{}]*\}|[\w.])/g, (_, f, a, b) => `\\${f}{${a.replace(/^\{|\}$/g, '')}}{${b.replace(/^\{|\}$/g, '')}}`);
  // innermost-first so nested fractions come out right
  for (let k = 0; k < 5 && /\\[dt]?frac/.test(s); k++) s = s.replace(/(?:(\d)\s*)?\\[dt]?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, (_, w, a, b) => `${w ? w + ' ' : ''}${wrap(a)}/${wrap(b)}`);
  s = s.replace(/\\sqrt\s*\{([^{}]*)\}/g, (_, a) => `√${wrap(a)}`);
  const SYM: Record<string, string> = {
    times: '×', div: '÷', cdot: '·', pm: '±', le: '≤', leq: '≤', ge: '≥', geq: '≥', neq: '≠', ne: '≠', pi: 'π',
    degree: '°', circ: '°', angle: '∠', triangle: '△', approx: '≈', infty: '∞', left: '', right: '', quad: ' ', text: '', mathrm: '', displaystyle: '',
  };
  s = s.replace(/\\([a-zA-Z]+)/g, (m, w) => (w in SYM ? SYM[w] : m));
  s = s.replace(/\^\{?2\}?/g, '²').replace(/\^\{?3\}?/g, '³').replace(/\\[,;! ]/g, ' ').replace(/[{}]/g, '');
  return s;
}
const wrap = (x: string) => (/^[\w.²³√-]+$/u.test(x.trim()) ? x.trim() : `(${x.trim()})`);

/** For comparing typed answers: "$\\frac{3}{4}$", "3/4" and "¾" are the same answer; spaces and case don't matter. */
export const normAnswer = (s: string) => richToPlain(parseRich(s)).replace(/\s+/g, '').toLowerCase();
