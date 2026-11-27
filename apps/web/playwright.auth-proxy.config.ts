import { defineConfig } from '@playwright/test';
import base from './playwright.config';

// Never reuse the live API: the existing fixture migrates/seeds its own unique DB.
const origins = [
  'http://localhost:3100',
  'http://127.0.0.1:3100',
  'http://192.168.1.27:3100',
  'http://100.112.244.40:3100',
];

export default defineConfig({
  ...base,
  testMatch: 'auth-proxy.spec.ts',
  retries: 0,
  use: { ...base.use, trace: 'off', screenshot: 'off', video: 'off' },
  webServer: [
    {
      command: '../../node_modules/.bin/tsx ../api/tests/gym-03.browser-fixture.ts',
      url: 'http://127.0.0.1:4103/health',
      reuseExistingServer: false,
      env: {
        NODE_ENV: 'test',
        COOKIE_SECURE: 'false',
        CORS_ORIGIN: origins.join(','),
        API_PUBLIC_URL: origins[0],
        WEB_URL: origins[0],
        GOOGLE_CLIENT_ID: '',
        GOOGLE_CLIENT_SECRET: '',
        FACEBOOK_APP_ID: '',
        FACEBOOK_APP_SECRET: '',
      },
      gracefulShutdown: { signal: 'SIGTERM', timeout: 10000 },
    },
    {
      command: 'npm run dev -- --host 0.0.0.0 --port 3100 --strictPort',
      url: origins[1],
      reuseExistingServer: false,
      // Empty overrides old local .env values and exercises the client's default.
      env: { VITE_API_BASE_URL: '', API_PROXY_TARGET: 'http://127.0.0.1:4103' },
      gracefulShutdown: { signal: 'SIGTERM', timeout: 10000 },
    },
  ],
});
