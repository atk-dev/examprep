import { isNative } from './platform';

/**
 * Android back button: first let an open overlay close itself (it listens for "app:back" and
 * calls preventDefault), then go back in the app, and on the home screen put the app in the background.
 */
export const BACK_EVENT = 'app:back';

export async function initShell() {
  if (!isNative) return;
  const [{ App }, { StatusBar, Style }, { SplashScreen }] = await Promise.all([
    import('@capacitor/app'),
    import('@capacitor/status-bar'),
    import('@capacitor/splash-screen'),
  ]);
  StatusBar.setStyle({ style: Style.Light }).catch(() => {});
  StatusBar.setBackgroundColor({ color: '#eef2ff' }).catch(() => {});
  App.addListener('backButton', () => {
    const ev = new CustomEvent(BACK_EVENT, { cancelable: true });
    window.dispatchEvent(ev);
    if (ev.defaultPrevented) return;
    const atHome = location.hash === '' || location.hash === '#/' || location.hash === '#';
    if (!atHome) history.back();
    else App.minimizeApp();
  });
  // The first screen has rendered by the time this runs.
  requestAnimationFrame(() => SplashScreen.hide().catch(() => {}));
}
