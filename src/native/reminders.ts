import type { ISODate, Settings } from '../types';
import type { PlanFile, PlanTask } from '../plan/planSchema';
import { addDaysISO, fromISO, weekday } from '../logic/dates';
import { isNative } from './platform';

export interface Reminder {
  id: number;
  at: Date;
  title: string;
  body: string;
}

const TITLE = 'ตะลุยโจทย์ ม.1';
const DAYS = 30;
const EVENING = '20:00';

const at = (date: ISODate, hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  const d = fromISO(date);
  d.setHours(h || 0, m || 0, 0, 0);
  return d;
};
// yyyymmdd·10 + kind keeps ids unique, stable and inside Android's 32-bit range.
const idOf = (date: ISODate, kind: number) => Number(date.replace(/-/g, '')) * 10 + kind;

const taskLine = (t: PlanTask, subjects: Map<string, string>) => {
  const subject = t.subject ? subjects.get(t.subject) : undefined;
  const timer = t.minutes ? ` · ⏱${t.minutes}′` : '';
  return `${subject ? `${subject} · ` : ''}${t.title}${timer}`;
};

/**
 * Notifications for the next 30 days (pure, so it can be tested):
 * a daily one at the reminder time with that day's plan task (skipping rest days with nothing
 * planned), plus an evening-before reminder for each mock exam and for the exam itself.
 */
export function buildReminders(settings: Settings, plan: PlanFile | null, today: ISODate, now: Date): Reminder[] {
  const time = settings.reminderTime ?? '19:00';
  const subjects = new Map((plan?.subjects ?? []).map((s) => [s.id, s.name]));
  const byDate = new Map<ISODate, PlanTask[]>();
  for (const t of plan?.tasks ?? []) byDate.set(t.date, [...(byDate.get(t.date) ?? []), t]);
  const out: Reminder[] = [];

  for (let i = 0; i < DAYS; i++) {
    const d = addDaysISO(today, i);
    if (d >= settings.examDate) break;
    const tasks = (byDate.get(d) ?? []).filter((t) => t.type !== 'exam');
    const rest = settings.restWeekdays.includes(weekday(d));
    let body: string | null = null;
    if (plan) {
      if (tasks.length) body = `วันนี้: ${tasks.map((t) => taskLine(t, subjects)).join(' / ')}`;
      else if (!rest) body = 'วันนี้ไม่มีงานในแผน · ทวนข้อผิดที่ถึงกำหนดได้เลย';
    } else if (!rest) {
      body = 'ทำโจทย์ตามโควต้าวันนี้ แล้วทวนข้อที่ถึงกำหนด';
    }
    if (body) out.push({ id: idOf(d, 1), at: at(d, time), title: TITLE, body });
  }

  const eves: { date: ISODate; body: string }[] = [
    ...(plan?.mocks ?? []).map((m) => ({ date: m.date, body: `พรุ่งนี้สอบจำลองครั้งที่ ${m.n} · เตรียมอุปกรณ์ นอนให้พอ` })),
    { date: settings.examDate, body: `พรุ่งนี้${settings.examName} · เตรียมบัตร เครื่องเขียน และพักผ่อนให้เต็มที่ สู้ๆ!` },
  ];
  const last = addDaysISO(today, DAYS);
  for (const e of eves) {
    const eve = addDaysISO(e.date, -1);
    if (eve >= today && eve < last) out.push({ id: idOf(eve, 2), at: at(eve, EVENING), title: TITLE, body: e.body });
  }

  return out.filter((r) => r.at.getTime() > now.getTime()).sort((a, b) => a.at.getTime() - b.at.getTime());
}

/** Android 13+ asks before an app may show notifications. */
export async function notificationPermission(request = false): Promise<'granted' | 'denied' | 'prompt' | 'unsupported'> {
  if (!isNative) return 'unsupported';
  const { LocalNotifications } = await import('@capacitor/local-notifications');
  const cur = await LocalNotifications.checkPermissions();
  if (cur.display === 'granted' || !request) return cur.display === 'granted' ? 'granted' : cur.display === 'denied' ? 'denied' : 'prompt';
  const res = await LocalNotifications.requestPermissions();
  return res.display === 'granted' ? 'granted' : 'denied';
}

/** Replace all scheduled reminders with the next 30 days (called on start, resume and settings/plan changes). */
export async function syncReminders(settings: Settings | undefined, plan: PlanFile | null, today: ISODate) {
  if (!isNative || !settings) return;
  const { LocalNotifications } = await import('@capacitor/local-notifications');
  const pending = await LocalNotifications.getPending();
  if (pending.notifications.length) await LocalNotifications.cancel({ notifications: pending.notifications.map((n) => ({ id: n.id })) });
  if (!settings.notifyDaily || (await notificationPermission()) !== 'granted') return;
  const list = buildReminders(settings, plan, today, new Date());
  if (!list.length) return;
  await LocalNotifications.schedule({
    notifications: list.map((r) => ({
      id: r.id,
      title: r.title,
      body: r.body,
      largeBody: r.body,
      schedule: { at: r.at, allowWhileIdle: true },
      extra: { route: '/' },
    })),
  });
}

/** Tapping a notification opens Today. */
export async function onReminderTap() {
  if (!isNative) return;
  const { LocalNotifications } = await import('@capacitor/local-notifications');
  LocalNotifications.addListener('localNotificationActionPerformed', () => {
    location.hash = '#/';
  });
}
