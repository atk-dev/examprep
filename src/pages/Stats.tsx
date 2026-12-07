import { useGame } from '../hooks/useGame';
import { BADGES } from '../logic/game';
import { BADGE_ICON } from '../components/BadgeWatcher';
import { BarList, CalendarHeatmap, PlanChart } from '../components/charts';
import { ProgressBar, pct } from '../components/ui';
import { addDaysISO, todayISO } from '../logic/dates';
import { dailyCounts, planGap, planVsActual, weakTopics } from '../logic/insights';
import { planCurve, taskGap } from '../plan/progress';
import { FREEZE_MAX, MISTAKE_LABELS, mistakeBreakdown, streak } from '../logic/stats';
import type { AppData } from '../hooks/useAppData';
import type { MistakeReason } from '../types';

export function Tile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="card p-3">
      <div className="text-xs font-semibold text-muted-fg">{label}</div>
      <div className="font-display text-3xl font-bold">{value}</div>
      {sub && <div className="text-xs text-muted-fg">{sub}</div>}
    </div>
  );
}

export default function Stats({ data }: { data: AppData }) {
  const s = data.settings!;
  const today = todayISO();
  const counts = dailyCounts(data.attempts);
  const firstCorrect = data.states.filter((x) => x.firstResult === 'correct').length;
  const minutes = data.dailyLogs.reduce((n, l) => n + l.minutes, 0);
  const gap = data.planMode ? taskGap(data.tasks, today, data.taskCtx).gap : planGap(s, today, data.states, data.total);
  const unit = data.planMode ? 'งาน' : 'ข้อ';
  const mistakes = mistakeBreakdown(data.attempts);
  const weak = weakTopics(data.progress);
  const firstDay = data.attempts.reduce((m, a) => (a.date < m ? a.date : m), s.startDate);

  const game = useGame(data);
  const unlocked = new Map(data.badges.map((b) => [b.id, b.unlockedAt]));

  return (
    <>
      <section className="card space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">ระดับ {game.level.level}</h2>
          <span className="font-display text-lg font-bold text-amber-800">{game.xp.toLocaleString('th-TH')} XP</span>
        </div>
        <ProgressBar value={game.level.into / game.level.need} color="#f59e0b" />
        <p className="text-xs text-muted-fg">อีก {game.level.need - game.level.into} XP ถึงระดับ {game.level.level + 1} · วันนี้ {game.todayXp}/{game.goal} XP · มงกุฎ {game.crowns}</p>
        <p className="text-xs text-muted-fg">
          ❄️ ตัวกันไฟดับ {game.freezes}/{FREEZE_MAX} {game.freezes < FREEZE_MAX && `· อีก ${game.nextFreezeIn} XP ได้อันใหม่`} — ใช้อัตโนมัติเมื่อพลาดวันเรียน ไฟต่อเนื่องไม่ดับ
        </p>
        <p className="text-xs text-muted-fg">เป้าหมายวันนี้: {game.goal} XP และโจทย์จริง {game.realGoal} ข้อ (ทำแล้ว {game.todayReal})</p>
      </section>

      <section className="card space-y-3">
        <h2 className="text-lg font-bold">เหรียญรางวัล {unlocked.size}/{BADGES.length}</h2>
        <ul className="grid grid-cols-3 gap-3">
          {BADGES.map((b) => {
            const Icon = BADGE_ICON[b.icon];
            const got = unlocked.has(b.id);
            return (
              <li key={b.id} className="flex flex-col items-center gap-1 text-center" aria-label={`${b.title}: ${b.desc}${got ? ' (ได้แล้ว)' : ' (ยังไม่ได้)'}`}>
                <span className={`grid h-14 w-14 place-items-center rounded-full ${got ? 'bg-amber-400 text-fg shadow-[0_4px_0_0_#b45309]' : 'bg-muted text-muted-fg'}`}>
                  <Icon size={26} aria-hidden />
                </span>
                <span className={`text-xs font-semibold ${got ? '' : 'text-muted-fg'}`}>{b.title}</span>
              </li>
            );
          })}
        </ul>
      </section>

      <div className="grid grid-cols-2 gap-3">
        <Tile label="ทำแล้ว" value={`${data.done}`} sub={`จาก ${data.total} ข้อ`} />
        <Tile label="ถูกครั้งแรก" value={pct(data.done ? firstCorrect / data.done : null)} sub="ไม่นับการทวน" />
        <Tile label="เทียบแผน" value={gap >= 0 ? `+${gap}` : `${gap}`} sub={gap >= 0 ? `${unit} นำแผน` : `${unit} ช้ากว่าแผน`} />
        <Tile label="ต่อเนื่อง" value={`${streak(data.attempts, today, data.xpDays)} วัน`} sub={`เรียนรวม ${Math.round(minutes / 60)} ชม.`} />
      </div>

      <section className="card">
        <h2 className="text-lg font-bold">ความคืบหน้าเทียบแผน</h2>
        <p className="mb-2 text-xs text-muted-fg">จำนวนข้อสะสม (รอบแรก)</p>
        <PlanChart points={data.planMode ? planCurve(data.tasks, data.states, today) : planVsActual(s, data.states, data.total, today)} today={today} />
      </section>

      <section className="card">
        <h2 className="mb-1 text-lg font-bold">ปฏิทินการเรียน (ถึงวันสอบ)</h2>
        <CalendarHeatmap counts={counts} from={firstDay} to={addDaysISO(s.examDate, -1)} today={today} />
      </section>

      <section className="card">
        <h2 className="mb-3 text-lg font-bold">ถูกครั้งแรกรายวิชา</h2>
        <BarList
          max={1}
          format={(v) => pct(v)}
          rows={data.progress
            .filter((p) => p.total > 0)
            .map((p) => ({ key: String(p.subject.id), label: p.subject.name, sub: `${p.done} ข้อ`, value: p.accuracy, color: p.subject.color }))}
        />
      </section>

      <section className="card">
        <h2 className="mb-3 text-lg font-bold">สาเหตุที่ทำผิด</h2>
        {Object.values(mistakes).some((n) => n > 0) ? (
          <BarList
            format={(v) => `${v} ข้อ`}
            rows={(Object.keys(MISTAKE_LABELS) as MistakeReason[]).map((r) => ({ key: r, label: MISTAKE_LABELS[r], value: mistakes[r], color: '#e11d48' }))}
          />
        ) : (
          <p className="text-sm text-muted-fg">ยังไม่มีข้อผิดที่ระบุสาเหตุ</p>
        )}
      </section>

      <section className="card">
        <h2 className="mb-2 text-lg font-bold">หัวข้อที่ควรเสริม</h2>
        {weak.length ? (
          <ul className="divide-y divide-muted text-sm">
            {weak.map((w) => (
              <li key={w.t.topic.id} className="flex justify-between py-2">
                <span><span className="mr-1.5 inline-block h-2 w-2 rounded-full" style={{ background: w.subject.color }} />{w.subject.name} · {w.t.topic.name}</span>
                <b>{pct(w.t.accuracy)}</b>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-fg">ยังไม่มี (ต้องทำอย่างน้อย 5 ข้อต่อหัวข้อ และถูกต่ำกว่า 80%)</p>
        )}
      </section>
    </>
  );
}
