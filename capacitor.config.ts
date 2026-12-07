import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.atkdev.examprep',
  appName: 'ตะลุยโจทย์ ม.1',
  webDir: 'dist',
  android: {
    // Keep the WebView's IndexedDB/localStorage between app updates (default), and allow the
    // Android file picker for <input type="file"> (bank/backup import).
    allowMixedContent: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 0, // hidden from JS once the app has rendered
      launchAutoHide: false,
      backgroundColor: '#eef2ff',
      showSpinner: false,
    },
    // Android 15+ draws apps edge to edge. The page already uses viewport-fit=cover and
    // env(safe-area-inset-*) padding, so let Capacitor pass the real insets through.
    SystemBars: {
      insetsHandling: 'css',
      initialViewportFitValueHint: 'cover',
      style: 'LIGHT', // dark icons on the light app background
    },
    StatusBar: {
      backgroundColor: '#eef2ff', // used on older Android versions without edge-to-edge
      style: 'LIGHT',
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_notify',
      iconColor: '#4f46e5',
    },
  },
};

export default config;
