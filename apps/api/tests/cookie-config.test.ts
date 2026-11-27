import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';

test('plain HTTP dev may opt out of Secure; production cannot', () => {
  for (const [nodeEnv, cookieSecure, expected] of [
    ['development', 'false', false],
    ['development', 'true', true],
    ['production', 'false', true],
    ['production', 'true', true],
  ] as const) {
    const result = spawnSync(process.execPath, [
      '--import', 'tsx', '--input-type=module', '-e',
      "import { config } from './src/config/index.ts'; console.log(config.cookie.secure);",
    ], {
      cwd: new URL('../', import.meta.url),
      env: { ...process.env, NODE_ENV: nodeEnv, COOKIE_SECURE: cookieSecure },
      encoding: 'utf8',
    });
    assert.equal(result.status, 0);
    assert.equal(result.stdout.trim(), String(expected), `${nodeEnv}/${cookieSecure}`);
  }
});
