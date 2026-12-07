# Question bank (`examprep-questions` v1.2)

A bank is a **zip**: `examprep-questions.json`, a `figures/` folder (and `audio/` if needed) and an optional `report.md`.
Import it in **ตั้งค่า → คลังข้อสอบ**. It is stored only on that device; images are shrunk to ≤1000px WebP on import.
Versions 1.1 and 1.2 only **add optional fields**, so older files stay valid.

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
| `format: "rich"` | In `text`, choices, `solution` and passages: `**bold**`, `__underline__`, `*italic*`, `$LaTeX$` math (e.g. `$\frac{3}{4}$`, `$x^2$`, `$\sqrt{2}$`). Write `\$` for a literal dollar sign. Plain files are shown exactly as written. |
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

## Extraction prompt for summaries and basic questions (1.2)

> Read the chapter summary pages (`[เนื้อหา]` files) in `<folder>` and the existing `examprep-questions.json`.
> Add to that same file (keep everything already in it; set `"version": 1.2` and `"textFormat": "rich"`):
> 1. For each chapter, one entry in `lessons` with `chapter` = the chapter's exam id (e.g. `prep-math-04`):
>    3–8 short cards, one idea per card, **copied or closely condensed from the book's summary** (no new facts),
>    key words in `**bold**`, math in `$LaTeX$`, a cropped PNG figure when the page has a diagram.
> 2. For each chapter, a basic set `exams[]: { "id": "<chapter>-basic", "chapter": "<chapter>", "level": "basic" }`
>    with 5–10 easy one-step questions that check the summary's key points (definitions, simple examples, reading
>    a figure). Use only facts from the summary, 4 choices, `answer` and a one-line `solution` that points back
>    to the summary. Number them 1, 2, 3… within the set. Mark every one `needsReview: true` with
>    `reviewNote: "สร้างจากสรุป ควรตรวจ"` so a parent or teacher can check them.
> 3. Keep ids unique and every image path present; re-zip as `examprep-questions.zip` with `figures\` and
>    `report.md` (add per chapter: cards, basic questions).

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
