import { useEffect } from 'react';

/** Keep the screen on while `active` (timed quizzes, mock exams). Uses the Screen Wake Lock API. */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;
    const acquire = async () => {
      try {
        lock = await navigator.wakeLock.request('screen');
      } catch {
        /* not allowed right now (e.g. page hidden) */
      }
    };
    // The lock is dropped when the app goes to the background; take it again on return.
    const onVisible = () => {
      if (!cancelled && document.visibilityState === 'visible') acquire();
    };
    acquire();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisible);
      lock?.release().catch(() => {});
    };
  }, [active]);
}
