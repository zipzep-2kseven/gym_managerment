import { defineConfig } from '@playwright/test';
import base from './playwright.config';

// Mocked API (see e2e/auth-landing.spec.ts): only the web dev server is started.
export default defineConfig({
  ...base,
  testMatch: 'auth-landing.spec.ts',
  retries: 0,
  use: { ...base.use, baseURL: 'http://127.0.0.1:3113', trace: 'off', screenshot: 'off', video: 'off' },
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 3113 --strictPort',
    url: 'http://127.0.0.1:3113',
    reuseExistingServer: false,
  },
});
