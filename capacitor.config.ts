import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'ru.carvibe.app',
  appName: 'CarVibe',
  webDir: 'dist',
  bundledWebRuntime: false,
  // Load the same hosted CarVibe site that is confirmed to work in Chrome.
  // This avoids relying on the bundled local web assets while diagnosing Android startup.
  server: {
    url: 'https://carvibe-web.vercel.app',
    cleartext: false,
  },
  android: {
    allowMixedContent: false,
  },
};

export default config;
