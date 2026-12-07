import { DEFAULT_GOAL, GOALS } from '../logic/game';
import { saveFile } from '../native/files';
import { APK_URL, isNative } from '../native/platform';
import { notificationPermission } from '../native/reminders';
import { CalendarPlus, Download, Smartphone, Settings as SettingsIcon, Trash2, Upload } from 'lucide-react';
import { ICON, PageTitle, Toast } from '../components/ui';
import { BankImport, PlanImport } from '../components/ImportPanels';
import { useEffect, useRef, useState } from 'react';
import { db } from '../db/db';
import { saveSettings } from '../db/actions';
import { exportBackupZip, importBackup, readBackupFile } from '../db/backup';
import { TH_WEEKDAYS, todayISO } from '../logic/dates';
import { defaultPhases } from '../logic/plan';
import { reminderICS } from '../logic/reminders';
import TopicEditor from '../components/TopicEditor';
import type { AppData } from '../hooks/useAppData';
import type { Settings } from '../types';
import { checkMathQuestion, type MathIssue } from '../logic/mathCheck';

/** Checks the math of the questions already in the app (KaTeX loads only for this). */
function MathCheck() {
  const [issues, setIssues] = useState<MathIssue[] | null>(null);
  const [busy, setBusy] = useState(false);
  async function run() {
    setBusy(true);
    const [{ default: katex }, qs] = await Promise.all([import('katex'), db.questions.toArray()]);
    const parse = (tex: string) => katex.renderToString(tex, { throwOnError: true });
    setIssues(qs.filter((q) => !q.tags?.includes('auto')).flatMap((q) => checkMathQuestion({ id: q.setKey, no: q.no, type: q.type, text: q.text, format: q.format, choices: q.choices, answer: q.answer, solution: q.solution }, parse)));
    setBusy(false);
  }
  return (
    <div className="space-y-2">
      <button className="btn-ghost w-full" onClick={run} disabled={busy}>{busy ? 'กำลังตรวจ…' : 'ตรวจสูตรและสมการคณิต'}</button>
      {issues && (
        <div role="status" className="text-sm">
          {issues.length === 0 ? (
            <p className="font-semibold text-success">สูตรและสมการถูกต้องทั้งหมด ✓</p>
          ) : (
            <>
              <p className="font-semibold text-warning">พบ {issues.length} จุดที่ควรตรวจกับหนังสือ</p>
              <ul className="mt-1 max-h-72 space-y-1 overflow-y-auto">
                {issues.slice(0, 200).map((m, i) => <li key={i}><span className="font-semibold">{m.where}</span> · {m.message}</li>)}
              </ul>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default function SettingsPage({ data }: { data: AppData }) {
  const [s, setS] = useState<Settings>(data.settings!);
  const [msg, setMsg] = useState('');
  const [open, setOpen] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  // lastBackupAt changes on export; it isn't something the form edits
  const strip = (x: Settings) => ({ ...x, lastBackupAt: undefined, mockMinutesPerProblem: undefined });
  const dirty = JSON.stringify(strip(s)) !== JSON.stringify(strip(data.settings!));
  const pinValid = s.parentPin.length === 0 || s.parentPin.length === 4;
  const phasesValid = s.startDate <= s.phase1End && s.phase1End < s.phase2End && s.phase2End < s.phase3End && s.phase3End < s.examDate;

  const flash = (m: string) => {
    setMsg(m);
    setTimeout(() => setMsg(''), 3000);
  };

  const download = (blob: Blob, name: string) => saveFile(blob, name, blob.type);
  const [perm, setPerm] = useState<string>('');
  useEffect(() => {
    if (isNative) notificationPermission().then(setPerm);
  }, []);

  async function toggleNotify(on: boolean) {
    if (on) {
      const p = await notificationPermission(true);
      setPerm(p);
      if (p !== 'granted') return flash('ต้องอนุญาตการแจ้งเตือนในการตั้งค่าของโทรศัพท์ก่อน');
    }
    await db.settings.update('main', { notifyDaily: on, reminderTime: s.reminderTime ?? '19:00' });
    setS({ ...s, notifyDaily: on });
    flash(on ? 'เปิดแจ้งเตือนทุกวันแล้ว ✓' : 'ปิดแจ้งเตือนแล้ว');
  }

  async function doExport() {
    const zip = await exportBackupZip(db);
    download(new Blob([zip.slice().buffer as ArrayBuffer], { type: 'application/zip' }), `examprep-backup-${todayISO()}.zip`);
    await db.settings.update('main', { lastBackupAt: Date.now() });
  }

  async function doReminder() {
    const reminderTime = s.reminderTime ?? '19:00';
    const settings = { ...data.settings!, reminderTime };
    const appUrl = location.href.split('#')[0];
    download(new Blob([reminderICS(settings, todayISO(), appUrl)], { type: 'text/calendar' }), 'examprep-reminder.ics');
    await db.settings.update('main', { reminderTime });
  }

  async function doImport(file: File) {
    try {
      const { backup: b, figures } = readBackupFile(new Uint8Array(await file.arrayBuffer()));
      if (!confirm('ข้อมูลปัจจุบันจะถูกแทนที่ด้วยไฟล์สำรอง ดำเนินการต่อ?')) return;
      await importBackup(db, b, figures);
      if (b.data.settings[0]) setS(b.data.settings[0] as Settings);
      flash('นำเข้าข้อมูลแล้ว ✓');
    } catch (e) {
      flash(`นำเข้าไม่สำเร็จ: ${(e as Error).message}`);
    }
  }

  async function resetAll() {
    if (!confirm('ลบข้อมูลทั้งหมดและเริ่มใหม่? (แนะนำให้สำรองข้อมูลก่อน)')) return;
    await Promise.all(db.tables.map((t) => t.clear()));
    location.reload();
  }

  const dateRow = (label: string, key: keyof Settings) => (
    <div>
      <label className="label" htmlFor={`set-${key}`}>{label}</label>
      <input id={`set-${key}`} type="date" className="input" value={s[key] as string} onChange={(e) => setS({ ...s, [key]: e.target.value })} />
    </div>
  );

  return (
    <>
      <PageTitle icon={SettingsIcon}>ตั้งค่า</PageTitle>

      <section className="card space-y-3">
        <h2 className="text-lg font-bold">แผนการเรียน</h2>
        {data.planMode ? (
          <>
            <p className="text-sm">ใช้แผน <b>{data.plan!.title}</b></p>
            <div>
              <label className="label" htmlFor="set-student">ชื่อนักเรียน</label>
              <input id="set-student" className="input" value={s.profile?.studentName ?? ''} onChange={(e) => setS({ ...s, profile: { ...s.profile, studentName: e.target.value } })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label" htmlFor="set-target">เป้าหมายคะแนน /{data.plan!.exam.totalScore ?? 200}</label>
                <input id="set-target" className="input" type="number" inputMode="numeric" min={0} max={data.plan!.exam.totalScore ?? 200}
                  value={s.profile?.targetScore ?? ''} onChange={(e) => setS({ ...s, profile: { ...s.profile, targetScore: e.target.value ? Number(e.target.value) : null } })} />
              </div>
              <div>
                <label className="label" htmlFor="set-teacher">ครูผู้สอน</label>
                <input id="set-teacher" className="input" value={s.profile?.teacherName ?? ''} onChange={(e) => setS({ ...s, profile: { ...s.profile, teacherName: e.target.value } })} />
              </div>
            </div>
            <p className="text-xs text-muted-fg">กด "บันทึกการตั้งค่า" ด้านล่างเพื่อบันทึกข้อมูลนักเรียน</p>
            <details>
              <summary className="flex min-h-11 items-center text-sm font-semibold text-primary">เปลี่ยนแผน</summary>
              <div className="pt-2">
                <PlanImport hasData={data.attempts.length > 0} onApplied={async () => setS((await db.settings.get('main'))!)} />
              </div>
            </details>
            <button
              className="min-h-11 text-sm font-semibold text-danger underline"
              onClick={async () => {
                if (!confirm('เลิกใช้แผนนี้ แล้วกลับไปให้แอปคำนวณโควต้าต่อวันเอง? (ประวัติการทำโจทย์ยังอยู่)')) return;
                await db.settings.update('main', { planMode: 'auto', phaseLabels: undefined });
                setS((await db.settings.get('main'))!);
              }}
            >
              เลิกใช้แผน
            </button>
          </>
        ) : (
          <>
            <p className="text-sm text-muted-fg">ตอนนี้แอปคำนวณโควต้าต่อวันเอง · ใช้แผนของครูหรืออัปโหลดแผน (JSON) ได้</p>
            <PlanImport hasData={data.attempts.length > 0} onApplied={async () => setS((await db.settings.get('main'))!)} />
          </>
        )}
      </section>

      <section className="card space-y-3">
        <h2 className="text-lg font-bold">คลังข้อสอบ</h2>
        <p className="text-sm text-muted-fg">
          {data.questions.length ? `มีโจทย์ในแอป ${data.questions.length} ข้อ · นำเข้าใหม่จะแทนที่ของเดิม (ประวัติการทำโจทย์ยังอยู่)` : 'ยังไม่มีโจทย์ในแอป'}
        </p>
        <BankImport />
        {data.questions.length > 0 && <MathCheck />}
      </section>

      <section className="card space-y-3">
        <h2 className="text-lg font-bold">การสอบและแผน</h2>
        <div>
          <label className="label" htmlFor="set-examName">ชื่อการสอบ</label>
          <input id="set-examName" className="input" value={s.examName} onChange={(e) => setS({ ...s, examName: e.target.value })} />
        </div>
        {dateRow('วันสอบ', 'examDate')}
        {data.planMode ? (
          <p className="rounded-2xl bg-muted/60 p-3 text-sm text-muted-fg">ช่วงต่างๆ กำหนดตามแผน "{data.plan!.title}"</p>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3">
              {dateRow('วันเริ่มแผน', 'startDate')}
              {dateRow('จบรอบแรก', 'phase1End')}
              {dateRow('จบช่วงแก้จุดอ่อน', 'phase2End')}
              {dateRow('จบช่วงฝึกจับเวลา', 'phase3End')}
            </div>
            <button className="min-h-11 text-sm font-semibold text-primary underline" onClick={() => setS({ ...s, ...defaultPhases(s.examDate) })}>
              คำนวณช่วงจากวันสอบใหม่
            </button>
          </>
        )}
        <div>
          <label className="label">วันพักประจำสัปดาห์</label>
          <div className="flex flex-wrap gap-2">
            {TH_WEEKDAYS.map((w, i) => (
              <button
                key={i}
                className="chip min-w-12 justify-center"
                aria-pressed={s.restWeekdays.includes(i)}
                onClick={() =>
                  setS({ ...s, restWeekdays: s.restWeekdays.includes(i) ? s.restWeekdays.filter((x) => x !== i) : [...s.restWeekdays, i] })
                }
              >
                {w}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="label" htmlFor="set-pin">รหัส PIN หน้าผู้ปกครอง (4 หลัก, เว้นว่าง = ไม่ล็อก)</label>
          <input
            id="set-pin"
            className="input"
            inputMode="numeric"
            maxLength={4}
            value={s.parentPin}
            onChange={(e) => setS({ ...s, parentPin: e.target.value.replace(/\D/g, '') })}
          />
        </div>
        {!pinValid && <p className="text-sm font-semibold text-danger" role="alert">รหัส PIN ต้องมี 4 หลัก หรือเว้นว่าง</p>}
        {!phasesValid && <p className="text-sm font-semibold text-danger" role="alert">ลำดับวันที่ไม่ถูกต้อง: เริ่ม ≤ รอบแรก &lt; แก้จุดอ่อน &lt; ฝึกจับเวลา &lt; วันสอบ</p>}
        <button
          className="btn-primary w-full"
          disabled={!dirty || !phasesValid || !pinValid}
          onClick={async () => {
            await saveSettings(db, { ...s, lastBackupAt: data.settings!.lastBackupAt, mockMinutesPerProblem: data.settings!.mockMinutesPerProblem });
            flash('บันทึกการตั้งค่าแล้ว ✓');
          }}
        >
          บันทึกการตั้งค่า
        </button>
      </section>

      <section className="card space-y-2">
        <h2 className="text-lg font-bold">หัวข้อในแต่ละวิชา</h2>
        <p className="text-sm text-muted-fg">บรรทัดละหัวข้อ: ชื่อหัวข้อ, จำนวนข้อ — เปลี่ยนจำนวนข้อได้โดยไม่เสียประวัติ</p>
        {data.subjects.map((sub) => {
          const ts = data.topics.filter((t) => t.subjectId === sub.id);
          return (
            <div key={sub.id} className="rounded-xl bg-muted/60 p-3">
              <button className="flex min-h-11 w-full items-center justify-between" aria-expanded={open === sub.id} onClick={() => setOpen(open === sub.id ? null : sub.id!)}>
                <span className="font-semibold">{sub.name}</span>
                <span className="text-sm text-muted-fg">
                  {ts.length} หัวข้อ · {ts.reduce((n, t) => n + t.problemCount, 0)} ข้อ {open === sub.id ? '▲' : '▼'}
                </span>
              </button>
              {open === sub.id && (
                <div className="mt-2">
                  <TopicEditor subject={sub} topics={ts} />
                </div>
              )}
            </div>
          );
        })}
      </section>

      <section className="card space-y-3">
        <h2 className="text-lg font-bold">เกมและเสียง</h2>
        <label className="flex min-h-11 items-center justify-between gap-3">
          <span>
            <span className="block font-semibold">เสียงประกอบ</span>
            <span className="block text-sm text-muted-fg">เสียงตอนตอบถูก/ผิด จบบทเรียน และเลเวลอัป</span>
          </span>
          <input type="checkbox" role="switch" className="h-7 w-7 shrink-0 accent-[var(--color-primary)]" aria-label="เสียงประกอบ"
            checked={data.settings!.sound !== false} onChange={(e) => db.settings.update('main', { sound: e.target.checked })} />
        </label>
        <div>
          <p className="label" id="goal-label">เป้าหมาย XP ต่อวัน</p>
          <div className="flex gap-2" role="group" aria-labelledby="goal-label">
            {GOALS.map((g) => (
              <button key={g} className="chip min-w-16 justify-center" aria-pressed={(data.settings!.dailyGoalXp ?? DEFAULT_GOAL) === g}
                onClick={() => db.settings.update('main', { dailyGoalXp: g })}>
                {g === 30 ? 'สบายๆ' : g === 50 ? 'ปกติ' : 'จริงจัง'} {g}
              </button>
            ))}
          </div>
        </div>
      </section>

      {isNative ? (
        <section className="card space-y-3">
          <h2 className="text-lg font-bold">แจ้งเตือน</h2>
          <label className="flex min-h-11 items-center justify-between gap-3">
            <span>
              <span className="block font-semibold">แจ้งเตือนทุกวัน</span>
              <span className="block text-sm text-muted-fg">บอกงานของวันนั้นตามแผน ข้ามวันพัก และเตือนคืนก่อนวันสอบจำลอง/วันสอบ</span>
            </span>
            <input type="checkbox" role="switch" className="h-7 w-7 shrink-0 accent-[var(--color-primary)]"
              checked={!!s.notifyDaily} onChange={(e) => toggleNotify(e.target.checked)} aria-label="แจ้งเตือนทุกวัน" />
          </label>
          <div>
            <label className="label" htmlFor="set-reminder-app">เวลาเตือน</label>
            <input id="set-reminder-app" type="time" className="input" value={s.reminderTime ?? '19:00'}
              onChange={async (e) => { setS({ ...s, reminderTime: e.target.value }); await db.settings.update('main', { reminderTime: e.target.value }); }} />
          </div>
          {perm === 'denied' && <p className="text-sm font-semibold text-danger" role="alert">โทรศัพท์ไม่อนุญาตการแจ้งเตือน · เปิดได้ที่ การตั้งค่า → แอป → ตะลุยโจทย์ ม.1 → การแจ้งเตือน</p>}
        </section>
      ) : (
      <section className="card space-y-2">
        <h2 className="text-lg font-bold">แจ้งเตือน</h2>
        <p className="text-sm text-muted-fg">
          เพิ่มนัด "ตะลุยโจทย์" ทุกวัน (ยกเว้นวันพัก) จนถึงวันสอบลงในปฏิทินของโทรศัพท์ ปฏิทินจะเตือนให้แม้ไม่ได้เปิดแอป
        </p>
        <div className="flex items-end gap-2">
          <div className="flex-1">
            <label className="label" htmlFor="set-reminder">เวลาเตือน</label>
            <input
              id="set-reminder"
              type="time"
              className="input"
              value={s.reminderTime ?? '19:00'}
              onChange={(e) => setS({ ...s, reminderTime: e.target.value })}
            />
          </div>
          <button className="btn-primary" onClick={doReminder}><CalendarPlus size={ICON.md} aria-hidden /> เพิ่มลงปฏิทิน</button>
        </div>
        <p className="text-xs text-muted-fg">ถ้าเปลี่ยนเวลา ให้ลบนัดเดิมในปฏิทินก่อนเพิ่มใหม่</p>
      </section>
      )}

      <section className="card space-y-2">
        <h2 className="flex items-center gap-2 text-lg font-bold"><Smartphone size={ICON.md} className="text-primary" aria-hidden /> แอป Android</h2>
        {isNative ? (
          <p className="text-sm text-muted-fg">เวอร์ชัน {__APP_VERSION__} · อัปเดตได้โดยติดตั้งไฟล์ใหม่ทับ ข้อมูลยังอยู่ครบ</p>
        ) : (
          <p className="text-sm text-muted-fg">ใช้งานออฟไลน์ได้เต็มที่ มีแจ้งเตือนทุกวัน · ข้อมูลในเว็บกับในแอปแยกกัน ย้ายด้วยการสำรอง (ส่งออก) แล้วนำเข้าในแอป</p>
        )}
        <a className="btn-ghost w-full" href={APK_URL} target="_blank" rel="noopener noreferrer">
          <Download size={ICON.md} aria-hidden /> {isNative ? 'ดาวน์โหลดเวอร์ชันล่าสุด' : 'ดาวน์โหลดแอป Android (.apk)'}
        </a>
      </section>

      <section className="card space-y-2">
        <h2 className="text-lg font-bold">สำรองข้อมูล</h2>
        <p className="text-sm text-muted-fg">ข้อมูลเก็บในเบราว์เซอร์เครื่องนี้เท่านั้น ควรสำรองทุกสัปดาห์ หรือใช้ย้ายไปเครื่องอื่น</p>
        <p className="text-xs text-muted-fg">
          สำรองล่าสุด: {data.settings!.lastBackupAt ? new Date(data.settings!.lastBackupAt).toLocaleString('th-TH') : 'ยังไม่เคย'}
        </p>
        <div className="flex gap-2">
          <button className="btn-primary flex-1" onClick={doExport}><Download size={ICON.md} aria-hidden /> ส่งออก</button>
          <button className="btn-ghost flex-1" onClick={() => fileRef.current?.click()}><Upload size={ICON.md} aria-hidden /> นำเข้า</button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json,application/zip,.zip"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) doImport(f);
              e.target.value = '';
            }}
          />
        </div>
        <button className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 text-sm font-semibold text-danger underline" onClick={resetAll}>
          <Trash2 size={ICON.sm} aria-hidden /> ลบข้อมูลทั้งหมด
        </button>
      </section>

      {msg && (
        <Toast>{msg}</Toast>
      )}
    </>
  );
}
