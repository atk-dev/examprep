# ตะลุยโจทย์สอบเข้า ม.1

Exam prep tracker for working through a problem book (topic summaries + ~1,600 problems) before the ม.1 entrance exam on **27 Mar 2027**. Thai UI, works offline, installable on phone/tablet. All data stays in the browser — use **ตั้งค่า → ส่งออก** to back up.

## How it plans your study
| Phase | Default dates | Focus |
|---|---|---|
| รอบแรก | start → 31 Jan | Read each topic summary, then do every problem |
| แก้จุดอ่อน | 1–28 Feb | Redo wrong problems, weak topics |
| ฝึกจับเวลา | 1–20 Mar | Mixed, timed practice |
| สัปดาห์สุดท้าย | 21–26 Mar | Light review only |

- **Daily quota** = problems left ÷ study days left in รอบแรก, recalculated every day (rest days skipped).
- **Suggestions** rotate subjects, favoring ones with more work left, lower accuracy, or not practiced lately.
- **Wrong answers come back** after 1, 3, then 7 days. Correct 3 times in a row = mastered.
- **Mistake reasons** (ไม่เข้าใจเนื้อหา / สะเพร่า / ไม่ทันเวลา / อ่านโจทย์ผิด) show where points are lost.

## Screens
- **วันนี้** – countdown, phase, today's quota, suggested topics, reviews due, study minutes
- **บันทึกโจทย์** – tap a number once = ✓, twice = ✗, then pick why
- **ทวนข้อผิด** – *ถึงกำหนด*: today's reviews · *สมุดข้อผิด*: every problem ever missed, filter by subject / reason / status, add a note with the key idea
- **ความคืบหน้า** – *รายหัวข้อ*: each topic's level · *สถิติ*: plan vs actual chart, study calendar to exam day, accuracy by subject, mistake reasons, weakest topics
- **ฝึกจับเวลา** (card on วันนี้) – mixed-subject sets of 10–50 problems at 1–2 min each, picked from the book with extra weight on open mistakes and weak topics; countdown survives closing the app; grade ✓ / ✗ / ไม่ทัน, results go into normal history and the mistake notebook; score trend per set
- **ผู้ปกครอง** (button on วันนี้) – PIN-locked weekly summary; send to LINE as an image or text
- **ตั้งค่า** – dates, rest days, topics, PIN, calendar reminder, backup

วันนี้ also changes with the phase: weak topics to fix in Feb, one timed set a day in March, a calm checklist in the final week. A banner appears when the last backup is over 7 days old.

## Teacher's plan and question bank
- **ใช้แผนของครู** (first launch or ตั้งค่า → แผนการเรียน) loads the bundled `public/plans/teacher-m1-2570.json`: the paper calendar "ปฏิทินเตรียมสอบเข้า ม.1" (9 พ.ย. 69 – 27 มี.ค. 70) — 39 chapters, 13 Pretests, review days, Saturday sessions and 5 mock exams. วันนี้ then shows exactly that day's task, a list of missed tasks, and the calendar/score pages under ความคืบหน้า. Any other plan in the same format can be uploaded ([docs/plan-format.md](docs/plan-format.md)).
- **คลังข้อสอบ** (ตั้งค่า → คลังข้อสอบ) imports a zip of questions, choices, answers, solutions and figures ([docs/question-format.md](docs/question-format.md)). Sets with questions are practised inside the app (check answer → book solution → why wrong → ask teacher on Saturday); sets without questions keep the ✓/✗ number grid. Banks stay on the device and are never committed.
- Backups are now a `.zip` that includes the plan, bank and figures; older `.json` backups still import.

## Learning path (เรียน)
The home tab is a Duolingo-style path per subject. Each chapter is a unit of steps from easy to hard: **สรุป** → **พื้นฐาน** → **ฝึก** (5 questions per lesson) → **ด่านท้ายบท** (10 mixed questions, needed for the chapter crown). Chapters without questions in the app have one "from the book" step. All chapters are open; inside a chapter each step unlocks after the previous one, and past practice counts.

- **Lessons:** check → instant feedback with sound and the book's solution; a missed question comes back at the end of the lesson until it is right (only the first answer counts for the review schedule and stats). No hearts or lives.
- **Rewards:** XP (10 per new correct answer, 5 per redo, bonuses for finishing and perfect lessons), levels, daily XP goal (30/50/100), streak, 1–3 stars per lesson, chapter crowns, 12 badges (Progress → สถิติ).
- **Settings → เกมและเสียง:** sound on/off and the daily goal. Motion follows the phone's reduced-motion setting.
- Each chapter starts with quick exercises — flash cards, matching, true/false, fill-in and ordering — made automatically from the chapter's short questions, or hand-made in bank format 1.3. Book questions are shown question-first with short answers as tiles, the passage and solution behind a tap.
- Summary cards and quick exercises come from the question bank format 1.2/1.3 (see [docs/question-format.md](docs/question-format.md), including an extraction prompt for the book's summary pages). The teacher's calendar is still under ความคืบหน้า → ปฏิทิน and "วันนี้".

## Android app
The same app also ships as an Android app (Capacitor), built by GitHub Actions on every push to `main`.

- **Install:** on the phone open **https://github.com/atk-dev/examprep/releases/latest/download/examprep.apk** (also linked in ตั้งค่า → แอป Android), allow "install unknown apps" for the browser once, then install. Update the same way: installing a newer APK over the old one keeps all data.
- **Moving data from the website:** the app has its own storage. On the website use ตั้งค่า → สำรองข้อมูล → ส่งออก, then in the app ตั้งค่า → นำเข้า (or on first launch: กู้คืนข้อมูล). Import the question bank zip again if it isn't in the backup.
- **App-only features:** daily notifications (ตั้งค่า → แจ้งเตือน: that day's task from the plan, skipping rest days, plus reminders the evening before mock exams and the exam), backups and reports go to the Android share sheet (Drive, LINE, Files), the back button works inside the app, the screen stays on during timed quizzes and mock exams, and everything works offline (fonts are bundled).
- **Build locally:** `npm run build:android`, then open `android/` in Android Studio (JDK 21, Android SDK 36).
- **Signing:** releases are signed with a key stored as Actions secrets `ANDROID_KEYSTORE_B64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`. Without them the workflow still builds a debug-signed APK (artifact only, not published). Keep a copy of the keystore: Android only accepts updates signed with the same key.

## Reminders
The app has no server, so it can't push notifications. Instead, **ตั้งค่า → แจ้งเตือน → เพิ่มลงปฏิทิน** downloads a calendar file with a daily study alarm (rest days skipped) until the exam, plus the exam day itself. Open it on the phone to add it to the calendar app.

## Setup
1. Open the app, confirm the exam date.
2. For each subject, paste topics from the book's contents, one per line: `ชื่อหัวข้อ, จำนวนข้อ`.
   Or tap **ใช้หัวข้อตัวอย่าง** to fill sample topics from the ป.4–6 curriculum (75 topics) with a problem count you choose (default 20 each), then edit them to match the book.
3. Pick rest days. Done.

## Develop
```bash
npm install
npm run dev      # local dev server
npm test         # unit tests (plan, review scheduling, stats, DB/backup)
npm run build    # production build in dist/
```
Pushing to `main` runs tests and deploys to GitHub Pages (enable Pages → Source: GitHub Actions in repo settings).

Stack: Vite, React, TypeScript, Tailwind CSS, Dexie (IndexedDB), vite-plugin-pwa.

## Roadmap
- **M1** ✅ setup, today plan, fast problem logging, mistake review, progress, backup, PWA
- **M2** ✅ mistake notebook with filters and notes, stats charts, parent view (PIN) + shareable weekly report
- **M3** ✅ timed mixed sets, phase-specific guidance, calendar reminders, backup reminder
- **M4** ✅ teacher's plan as JSON, in-app question bank and quiz, plan calendar, score sheets, mock-exam record
- **M5** ✅ Android app (Capacitor): notifications, share sheet, back button, offline fonts, APK releases
- **M6** ✅ learning path with XP, streaks, stars, crowns, badges, sound and animation; bank format 1.2 (summary cards, basic sets)
- **M7** ✅ daily review (missed questions plus 7- and 21-day check-ins of right ones), type-from-memory for known cards/fill-ins, book questions worth more XP than drills with a daily goal of 5 real questions, streak freezes (1 per 200 XP, max 2); quick exercise types (flash, match, true/false, fill, order) — bank format 1.3 plus auto-made ones; easier-to-read multiple choice; fractions drawn stacked everywhere (plain `3/4`, mixed `2 1/3`, `½`); math check for banks (`npm run check:math`, on import, and in Settings); น้องเขียว the frog mascot (original SVG, 3 moods) on the finish screen, answer bar and empty states
