import { Capacitor } from '@capacitor/core';

/** True inside the Android app; false on the website. */
export const isNative = Capacitor.isNativePlatform();

/** Where the newest Android build can always be downloaded (public GitHub release asset). */
export const APK_URL = 'https://github.com/atk-dev/examprep/releases/latest/download/examprep.apk';
