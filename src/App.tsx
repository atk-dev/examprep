import PathHome from './pages/PathHome';
import Lesson, { DailyReview, Redo } from './pages/Lesson';
import BadgeWatcher from './components/BadgeWatcher';
import { useGame } from './hooks/useGame';
import { setSoundEnabled } from './native/sound';
import { useEffect, useRef } from 'react';
import { initShell } from './native/shell';
import { isNative } from './native/platform';
import { onReminderTap, syncReminders } from './native/reminders';
import { todayISO } from './logic/dates';
import { Navigate, Route, Routes } from 'react-router-dom';
import { db } from './db/db';
import { seedIfEmpty } from './db/actions';
import { useAppData } from './hooks/useAppData';
import Layout from './components/Layout';
import Setup from './pages/Setup';
import Today from './pages/Today';
import Log from './pages/Log';
import Review from './pages/Review';
import Progress from './pages/Progress';
import SettingsPage from './pages/Settings';
import Parent from './pages/Parent';
import Mock from './pages/Mock';

export default function App() {
  useEffect(() => {
    seedIfEmpty(db);
    initShell();
    onReminderTap();
  }, []);
  const data = useAppData();

  // Android: keep the next 30 days of reminders in step with settings and the plan.
  const latest = useRef(data);
  latest.current = data;
  const s = data?.settings;
  const reminderKey = s ? [s.notifyDaily, s.reminderTime, s.examDate, s.restWeekdays.join(','), s.planMode, data?.plan?.title, data?.plan?.tasks.length].join('|') : '';
  useEffect(() => {
    if (!isNative || !reminderKey) return;
    syncReminders(latest.current?.settings, latest.current?.planMode ? latest.current.plan : null, todayISO()).catch(() => {});
  }, [reminderKey]);
  useEffect(() => {
    if (!isNative) return;
    let remove: (() => void) | undefined;
    import('@capacitor/app').then(({ App: CapApp }) =>
      CapApp.addListener('resume', () => {
        const d = latest.current;
        syncReminders(d?.settings, d?.planMode ? d.plan : null, todayISO()).catch(() => {});
      }).then((h) => (remove = () => h.remove())),
    );
    return () => remove?.();
  }, []);

  if (!data)
    return (
      <div className="mx-auto max-w-2xl space-y-4 p-4" aria-busy="true" aria-label="กำลังโหลด">
        {[180, 140, 120].map((h) => (
          <div key={h} className="card animate-pulse bg-card/70" style={{ height: h }} />
        ))}
      </div>
    );
  if (!data.settings?.setupDone) return <Setup data={data} />;

  return (
    <>
      <GameLayer data={data} />
      <Routes>
        {/* Lessons are full screen, without the menu bar */}
        <Route path="/lesson/:chapterKey/:stepId" element={<Lesson data={data} />} />
        <Route path="/redo/:topicId/:no" element={<Redo data={data} />} />
        <Route path="/daily-review" element={<DailyReview data={data} />} />
        <Route path="*" element={<MainScreens data={data} />} />
      </Routes>
    </>
  );
}

function GameLayer({ data }: { data: NonNullable<ReturnType<typeof useAppData>> }) {
  const game = useGame(data);
  setSoundEnabled(data.settings?.sound !== false);
  return <BadgeWatcher data={data} game={game} />;
}

function MainScreens({ data }: { data: NonNullable<ReturnType<typeof useAppData>> }) {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<PathHome data={data} />} />
        <Route path="/today" element={<Today data={data} />} />
        <Route path="/log" element={<Log data={data} />} />
        <Route path="/review" element={<Review data={data} />} />
        <Route path="/progress" element={<Progress data={data} />} />
        <Route path="/mock" element={<Mock data={data} />} />
        <Route path="/parent" element={<Parent data={data} />} />
        <Route path="/settings" element={<SettingsPage data={data} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}
