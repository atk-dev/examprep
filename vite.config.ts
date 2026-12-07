/// <reference types="vitest" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

// BASE_PATH is set by the GitHub Pages workflow (e.g. /examprep/).
const base = process.env.BASE_PATH ?? '/';
// CAPACITOR=1 builds the web assets for the Android app: served from the APK, so no service worker.
const isApp = process.env.CAPACITOR === '1';

export default defineConfig({
  base,
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      disable: isApp,
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'ตะลุยโจทย์สอบเข้า ม.1',
        short_name: 'ตะลุยโจทย์',
        lang: 'th',
        theme_color: '#4f46e5',
        background_color: '#f8fafc',
        display: 'standalone',
        start_url: base,
        icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' }],
      },
    }),
  ],
  define: {
    __APP_VERSION__: JSON.stringify(process.env.VERSION_NAME ?? process.env.npm_package_version ?? '0.0.0'),
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
