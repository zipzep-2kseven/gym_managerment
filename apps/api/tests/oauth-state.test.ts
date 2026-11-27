import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createOAuthState, verifyOAuthState, OAUTH_STATE_TTL } from '../src/utils/oauth-state.js';
import { readOAuthConfig, configuredProviders } from '../src/config/oauth.js';

test('state survives independent verification, binds provider and uses random nonce/verifier', () => {
  const flow = createOAuthState('google', 'test-secret', 1000);
  const second = createOAuthState('google', 'test-secret', 1000);
  assert.notEqual(flow.state, second.state);
  assert.notEqual(flow.verifier, second.verifier);
  assert.equal(verifyOAuthState(flow.cookie, flow.state, 'google', 'test-secret', 1001), flow.verifier);
  assert.throws(() => verifyOAuthState(flow.cookie, flow.state, 'facebook', 'test-secret', 1001));
  assert.throws(() => verifyOAuthState(flow.cookie, flow.state, 'google', 'other-secret', 1001));
});

test('state rejects missing, malformed, tampered, wrong, expired and future cookies', () => {
  const flow = createOAuthState('google', 'test-secret', 1000);
  const [payload, mac] = flow.cookie.split('.');
  const forged = `${payload}.${mac[0] === 'A' ? 'B' : 'A'}${mac.slice(1)}`;
  for (const cookie of [undefined, '', 'bad', flow.cookie + '.extra', forged]) {
    assert.throws(() => verifyOAuthState(cookie, flow.state, 'google', 'test-secret', 1001));
  }
  for (const state of [undefined, '', 'x'.repeat(43), [flow.state]]) {
    assert.throws(() => verifyOAuthState(flow.cookie, state, 'google', 'test-secret', 1001));
  }
  assert.throws(() => verifyOAuthState(flow.cookie, flow.state, 'google', 'test-secret', 999));
  assert.throws(() => verifyOAuthState(flow.cookie, flow.state, 'google', 'test-secret', 1000 + OAUTH_STATE_TTL));
});

test('provider enablement requires credentials and valid server-owned origins, never prevents startup', () => {
  const env = {
    API_PUBLIC_URL: 'http://localhost:4000', WEB_URL: 'http://localhost:3000',
    GOOGLE_CLIENT_ID: 'google-id', GOOGLE_CLIENT_SECRET: 'google-secret',
    FACEBOOK_APP_ID: 'facebook-id', FACEBOOK_APP_SECRET: 'facebook-secret',
  };
  assert.deepEqual(configuredProviders(readOAuthConfig(env)), { google: true, facebook: true });
  assert.deepEqual(configuredProviders(readOAuthConfig({})), { google: false, facebook: false });
  for (const key of ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET']) {
    assert.deepEqual(configuredProviders(readOAuthConfig({ ...env, [key]: '' })), { google: false, facebook: true });
  }
  for (const key of ['FACEBOOK_APP_ID', 'FACEBOOK_APP_SECRET']) {
    assert.deepEqual(configuredProviders(readOAuthConfig({ ...env, [key]: '' })), { google: true, facebook: false });
  }
  for (const invalid of ['', 'javascript:alert(1)', 'https://user:pass@example.com', 'https://example.com/path', 'https://example.com?next=evil']) {
    assert.deepEqual(configuredProviders(readOAuthConfig({ ...env, API_PUBLIC_URL: invalid })), { google: false, facebook: false });
    assert.deepEqual(configuredProviders(readOAuthConfig({ ...env, WEB_URL: invalid })), { google: false, facebook: false });
  }
  assert.deepEqual(configuredProviders(readOAuthConfig({ ...env, NODE_ENV: 'production' })), { google: false, facebook: false });
});
