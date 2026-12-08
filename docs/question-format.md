# Question bank (`examprep-questions` v1.3)

A bank is a **zip**: `examprep-questions.json`, a `figures/` folder (and `audio/` if needed) and an optional `report.md`.
Import it in **ตั้งค่า → คลังข้อสอบ**. It is stored only on that device; images are shrunk to ≤1000px WebP on import.
Versions 1.1, 1.2 and 1.3 only **add optional fields or types**, so older files stay valid.

> Question banks made from books are the publisher's content. Keep them out of this repository
> (`.gitignore` blocks `examprep-questions*`) and out of the published site.

```jsonc
{
  "format": "examprep-questions", "version": 1.1,
  "textFormat": "rich",                                   // 1.1: default for all text ("plain" if omitted)
  "subjects": [{ "id": "chemistry", "name": "เคมี", "color": "#7c3aed" }],   // 1.1: names for extra subjects
  "exams": [{
    "id": "prep-math-04", "title": "ข้อสอบวิชาคณิตศาสตร์ บทที่ 4 เศษส่วน", "school": "", "year": null,
    "file": "…pdf", "sessions": [], "language": "th",
    "source": { "book": "เตรียมสอบ ป.6 เข้า ม.1", "publisher": "…", "url": "", "license": "ใช้ส่วนตัว" }   // 1.1
  }],
  "passages": [{ "id": "p1", "exam": "prep-math-14", "subject": "math", "text": "…", "image": "figures/p1.png", "audio": "audio/p1.mp3" }],
  "questions": [{
    "id": "prep-math-04-001", "exam": "prep-math-04", "subject": "math", "no": 1,
    "type": "choice",                                      // choice | multi (1.1) | short | open
    "passage": null, "text": "ค่าของ $\\frac{2}{6}$ □ $\\frac{1}{8}$ ข้อใดถูก",
    "choices": [">", "<", { "text": "=" }, { "image": "figures/prep-math-04-001-c4.png" }],   // 1.1: text and/or image
    "answer": 1,                                           // multi: [1, 3]
    "solution": "…", "topic": "การเปรียบเทียบเศษส่วน",
    "image": "figures/…png", "audio": "audio/…mp3",       // audio: 1.1
    "points": 1, "tags": ["เศษส่วน", "ค.ร.น."], "page": 52,   // 1.1
    "format": "rich",                                      // 1.1: overrides textFormat for this question
    "needsReview": false, "reviewNote": ""
  }]
}
```

| Field | Notes |
|---|---|
| `subject` | Any id of letters/digits (`math`, `chemistry`, `aptitude`). `math thai science english social` get Thai names and colors automatically; give others a name in `subjects`. |
| `type` | `choice` (one answer) · `multi` (several answers, `answer: [1, 3]`) · `short` (typed answer, compared ignoring spaces/case) · `open` (written, self-graded against `solution`). |
| `answer` | 1-based choice number(s), or text for `short`. `null` = no key: the student self-grades. |
| `format: "rich"` | In `text`, choices, `solution` and passages: `**bold**`, `__underline__`, `*italic*`, `$LaTeX$` math (e.g. `$\frac{3}{4}$`, `$x^2$`, `$\sqrt{2}$`). Write `\$` for a literal dollar sign. Plain files are shown as written, except fractions. |
| Fractions | Always drawn stacked, in plain or rich text: `3/4`, mixed `2 1/3`, `½`, and `3/4` inside `$…$`. Dates (`27/3/2570`), long numbers (`2569/70`) and word slashes (`กม./ชม.`) are left alone. |
| `choices[]` | A string, or `{ "text": "…", "image": "figures/…" }` for picture choices. |
| `image`, `audio` | Paths inside the zip. Images: PNG/JPG/WebP, or SVG only if the source already has vector art (never redrawn). Audio: MP3/M4A/OGG/WAV. |
| `points`, `tags`, `page`, `source` | Shown with the question ("ที่มา: book · หน้า 52"); tags help find weak areas. |
| `needsReview` | Shows a "ตรวจกับหนังสือ" note with `reviewNote`. |

Exam ids that match a plan set id attach to that set; other exams become extra practice sets.

## Learning path content (1.2)
The app's learning path (เรียน tab) runs each chapter easy-first: **สรุป** (summary cards) → **พื้นฐาน** (basic questions) →
**ฝึก** (the chapter's questions, 5 at a time) → **ด่านท้ายบท** (10 mixed questions). Without 1.2 content a chapter simply starts at ฝึก.

```jsonc
{
  "format": "examprep-questions", "version": 1.2, "textFormat": "rich",
  "exams": [
    // a set of easy questions for chapter prep-math-04 (its own numbering 1, 2, 3, …)
    { "id": "prep-math-04-basic", "title": "พื้นฐานเศษส่วน", "chapter": "prep-math-04", "level": "basic" }
  ],
  "lessons": [{
    "id": "sum-math-04", "chapter": "prep-math-04", "subject": "math", "title": "สรุปเศษส่วน",
    "cards": [
      { "title": "เศษส่วนคืออะไร", "text": "…**กี่ส่วน**จากทั้งหมด เช่น $\\frac{3}{4}$", "image": "figures/sum-math-04-1.png" },
      { "title": "เศษส่วนที่เท่ากัน", "text": "…" }
    ]
  }],
  "questions": [{ "id": "prep-math-04-basic-001", "exam": "prep-math-04-basic", "subject": "math", "no": 1, "type": "choice", "…": "…" }]
}
```

| Field | Notes |
|---|---|
| `exams[].chapter` | The chapter the set belongs to: a plan set id (`prep-math-04`) or another exam id. |
| `exams[].level` | `basic` (shown before the chapter's questions), `practice` or `exam` (after). Default `exam`. |
| `lessons[]` | Summary cards for a chapter: 3–8 short cards, one idea each, with an optional picture. |

Chapter-linked sets are extra practice: they don't change the book progress totals or the teacher's calendar.
A bank may contain only `lessons` and basic sets; import it after the main bank only if it also contains the main
questions (each import replaces the previous bank), or merge both into one file.

## Quick exercises (1.3)
Short, one-tap exercises for the start of a chapter. Put them in a `basic` set linked to the chapter (as in 1.2).
On the path they are grouped by type, easy first: **บัตรคำ** (flash) → **จับคู่** (match) → **ถูกหรือผิด** (tf) →
**เติมคำ** (fill) → **เรียงลำดับ** (order) → ordinary basic questions → the book's questions → ด่านท้ายบท.

```jsonc
{ "type": "flash", "text": "ตัวส่วน", "back": "ตัวเลขด้านล่างของเศษส่วน", "answer": null },
{ "type": "tf", "text": "3/3 มีค่าน้อยกว่า 1", "answer": false, "solution": "3/3 = 1" },
{ "type": "match", "text": "จับคู่เศษส่วนกับทศนิยม", "answer": null,
  "pairs": [{ "left": "1/2", "right": "0.5" }, { "left": "1/4", "right": "0.25" }, { "left": "3/4", "right": "0.75" }] },
{ "type": "fill", "text": "เศษส่วนที่ตัวเศษน้อยกว่าตัวส่วนเรียกว่าเศษส่วน ___", "answer": ["แท้"], "bank": ["เกิน", "คละ"] },
{ "type": "order", "text": "เรียงจากน้อยไปมาก", "items": ["1/4", "1/3", "1/2", "1"], "answer": null }
```
(each also has the usual `id`, `exam`, `subject`, `no`)

| Type | Needs | How it is answered |
|---|---|---|
| `flash` | `text` (front), `back` | flip, then "จำได้" / "ยังไม่แม่น" (self-graded) |
| `tf` | `answer`: `true` / `false` | tap ถูก or ผิด |
| `match` | `pairs`: 2–6 `{ left, right }` | tap matching tiles; right first time = no wrong taps |
| `fill` | one `___` per blank in `text`, `answer`: one word per blank, optional `bank` of wrong words | tap words into the blanks |
| `order` | `items`: 2–8 in the correct order | tap them in order (shown shuffled) |

Keep every side short (a word or a short phrase, ≤ 40 characters) so it fits a tile on a phone.

**Foundation only.** Quick exercises are never made from exam questions: the app shows exactly the quick
sets in the bank, so a chapter with none starts with its summary cards and then the book's questions.
Write them as plain foundation knowledge (terms, definitions, rules, formulas, vocabulary), each item
complete on its own, with no exam wording such as "ข้อใดถูกต้อง", "ข้อใดต่อไปนี้" or "จากรูป".

## Extraction prompt for summaries and quick exercises (1.3)

> Read the chapter summary pages (`[เนื้อหา]` files) in `<folder>` and the existing `examprep-questions.json`.
> Add to that same file (keep everything already in it; set `"version": 1.3` and `"textFormat": "rich"`):
> 1. For each chapter, one entry in `lessons` with `chapter` = the chapter's exam id (e.g. `prep-math-04`):
>    3–8 short cards, one idea per card, **copied or closely condensed from the book's summary** (no new facts),
>    key words in `**bold**`, math in `$LaTeX$`, a cropped PNG figure when the page has a diagram.
> 2. Foundation only: every quick item is a basic fact a student must know before the exam questions make sense
>    (a term and its meaning, a rule, a formula, a vocabulary word with its translation, a step order). Take it from
>    the summary pages, never from an exam question, and make it complete on its own: no "ข้อใด…", "ข้อต่อไปนี้",
>    "จากรูป/ตาราง/บทความ", no reference to choices (ก ข ค ง) and no "ถูกทุกข้อ". A card reads like a textbook line,
>    e.g. front "ตัวส่วน", back "จำนวนที่อยู่ใต้เส้นเศษส่วน บอกว่าแบ่งทั้งหมดเป็นกี่ส่วน".
>    For each chapter, a quick set `exams[]: { "id": "<chapter>-quick", "title": "แบบฝึก<ชื่อบท>", "chapter": "<chapter>", "level": "basic" }`
>    with, from the summary's key terms and facts only:
>    - 6–10 `flash` cards (`text` = term or question, `back` = short definition/answer),
>    - 2–3 `match` items with 3–5 `pairs` each (term ↔ meaning, fraction ↔ decimal, word ↔ example…),
>    - 6–10 `tf` statements, about half true and half false, each false one with a one-line `solution` giving the fact,
>    - 3–6 `fill` sentences with one or two `___` blanks, `answer` words and 2–3 plausible wrong words in `bank`,
>    - 1–3 `order` items (steps of a method, a sequence, smallest → largest) with 3–6 `items`.
>    Keep every text short (a phone screen; tiles ≤ 40 characters). Number them 1, 2, 3… within the set.
>    Mark every one `needsReview: true` with `reviewNote: "สร้างจากสรุป ควรตรวจ"`.
> 3. Keep ids unique and every image path present; re-zip as `examprep-questions.zip` with `figures\` and
>    `report.md` (add per chapter: cards and quick exercises by type).

## Extraction prompt (for a Claude session on the computer that has the exam files)

> Read every exam and answer key in `<folder>` and convert them into a question bank for an exam-prep app.
> Output a zip named `examprep-questions.zip` containing `examprep-questions.json`, a `figures\` folder
> (plus `audio\` if there are listening files) and `report.md`, using the format `examprep-questions`
> version 1.1 described in `docs/question-format.md`. Rules:
> - Set `"textFormat": "rich"` and write formatting as `**bold**`, `__underline__`, `*italic*`; write all math
>   in LaTeX between `$…$` (fractions `$\frac{3}{4}$`, mixed numbers `$2\frac{4}{8}$`, powers `$x^2$`, roots `$\sqrt{2}$`).
>   Escape a literal dollar sign as `\$`.
> - Copy text exactly. Never guess or solve to fill in an answer: use `null` when the key doesn't give it.
> - `type`: `choice`, `multi` (answer is a list like `[1, 3]`), `short`, or `open`.
> - Picture choices: one image per choice as `{ "image": "figures/<id>-c1.png" }` (or `{ "text", "image" }`).
> - Shared passages, tables or listening clips go once in `passages`; set each question's `passage`.
> - Crop figures as PNG (≈1000px wide, white background, tight crop); use SVG only if the PDF already contains
>   the figure as vector graphics; never redraw a figure.
> - Add `page` (book page), `points` if the paper gives them, `tags`/`topic` (short Thai topic names), and the
>   book in each exam's `source`.
> - Use subject ids `math`, `thai`, `science`, `english`, `social`; for any other subject use a short English id
>   and add `{ "id", "name" }` to `subjects`.
> - Flag anything uncertain with `needsReview: true` and a short `reviewNote`.
> - Check ids are unique, JSON is valid, every image/audio path exists in the zip, and each exam's question count
>   matches the paper.
> - `report.md`: per exam, question count per subject, answers present, figures, audio, and the `needsReview` list.

## Checking the math

Before importing, check a bank file for math mistakes:

```
npm run check:math -- path/to/bank.zip
```

It lists `$` signs that aren't paired, LaTeX the app can't draw, LaTeX in a question that isn't `"rich"`,
worked sums that don't add up (`3/4 + 1/8 = 5/8`), and answer keys that disagree with the arithmetic the
question asks for (`2 1/2 × 4 = ?` keyed to `8`). Only plain arithmetic is checked; anything with letters
or units is skipped. The app runs the same check when a bank is imported, and in
**ตั้งค่า → คลังข้อสอบ → ตรวจสูตรและสมการคณิต** for the bank already in the app.

