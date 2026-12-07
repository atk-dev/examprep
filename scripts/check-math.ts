// Checks the math in a question bank before importing it:
//   npx vite-node scripts/check-math.ts path/to/bank.zip   (or examprep-questions.json)
// Lists unpaired $, LaTeX KaTeX can't read, LaTeX in plain questions, worked sums that
// don't add up, and answer keys that disagree with the arithmetic. Exit code 1 if any.
import { readFileSync } from 'node:fs';
import { strFromU8, unzipSync } from 'fflate';
import katex from 'katex';
import { checkMathQuestion } from '../src/logic/mathCheck';

const path = process.argv[2];
if (!path) {
  console.error('ใช้: npx vite-node scripts/check-math.ts <bank.zip | examprep-questions.json>');
  process.exit(2);
}
const bytes = readFileSync(path);
let json: string;
if (path.endsWith('.zip')) {
  const files = unzipSync(new Uint8Array(bytes));
  const name = Object.keys(files).find((f) => f.endsWith('examprep-questions.json'));
  if (!name) throw new Error('ไม่พบ examprep-questions.json ใน zip');
  json = strFromU8(files[name]);
} else json = bytes.toString('utf8');

const bank = JSON.parse(json);
const parse = (tex: string) => katex.renderToString(tex, { throwOnError: true });
const issues = [
  ...bank.questions.flatMap((q: Parameters<typeof checkMathQuestion>[0]) => checkMathQuestion({ ...q, format: q.format ?? bank.textFormat }, parse)),
  ...(bank.passages ?? []).flatMap((p: { id: string; text: string; format?: 'plain' | 'rich' }) =>
    checkMathQuestion({ id: `บทอ่าน ${p.id}`, text: p.text, format: p.format ?? bank.textFormat }, parse)),
];
for (const i of issues) console.log(`${i.where}: ${i.message}`);
console.log(`\n${bank.questions.length} ข้อ · พบ ${issues.length} จุดที่ควรตรวจ`);
process.exit(issues.length ? 1 : 0);
