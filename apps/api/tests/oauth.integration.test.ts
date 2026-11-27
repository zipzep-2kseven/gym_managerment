// Full app + disposable database. All provider HTTP is mocked; never calls Google/Meta.
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { eq } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/node-postgres/migrator';

Object.assign(process.env, {
  GOOGLE_CLIENT_ID: 'test-google-client', GOOGLE_CLIENT_SECRET: 'test-google-secret',
  FACEBOOK_APP_ID: 'test-facebook-app', FACEBOOK_APP_SECRET: 'test-facebook-secret',
  API_PUBLIC_URL: 'http://localhost:4000', WEB_URL: 'http://localhost:3000',
});
const { config } = await import('../src/config/index.js');
const url = new URL(process.env.DATABASE_URL!);
url.pathname = '/postgres';
const admin = new pg.Client({ connectionString: url.toString() });
await admin.connect();
const name = `oauth_test_${randomUUID().replaceAll('-', '')}`;
await admin.query(`CREATE DATABASE "${name}"`);
url.pathname = `/${name}`;
process.env.DATABASE_URL = url.toString();
// Import DB/app only AFTER changing DATABASE_URL.
const { db, pool, users, roles, userProfiles, userRoles } = await import('../src/database/index.js');
let server: import('node:http').Server | undefined;
const realFetch = globalThis.fetch;
let profile: Record<string, unknown> = {};
let calls = 0, tokenFailure = false, profileFailure = false, expectedChallenge = '';
let checks = 0, base = '';
const run = async (label: string, fn: () => Promise<void>) => {
  await fn(); checks++; console.log(`PASS OAuth: ${label}`);
};
const request = (path: string, cookie = '', body?: unknown) => realFetch(`${base}/api/v1/auth${path}`, {
  method: body === undefined ? 'GET' : 'POST', redirect: 'manual',
  headers: { Cookie: cookie, 'Content-Type': 'application/json',
    ...(body === undefined ? { 'Sec-Fetch-Site': 'cross-site', Referer: 'https://accounts.google.com/' } : { Origin: 'http://localhost:3000' }) },
  body: body === undefined ? undefined : JSON.stringify(body),
});
const cookieOf = (res: Response, key: string) =>
  res.headers.getSetCookie().find(value => value.startsWith(`${key}=`))?.split(';')[0] ?? '';
const start = async (provider = 'google') => {
  const res = await request(`/oauth/${provider}/start?return_to=https://attacker.example`);
  assert.equal(res.status, 302);
  const location = new URL(res.headers.get('location')!);
  assert.equal(location.searchParams.get('redirect_uri'), `http://localhost:4000/api/v1/auth/oauth/${provider}/callback`);
  assert.equal(location.searchParams.get('response_type'), 'code');
  assert.equal(location.hostname, provider === 'google' ? 'accounts.google.com' : 'www.facebook.com');
  if (provider === 'google') {
    expectedChallenge = location.searchParams.get('code_challenge')!;
    assert.equal(location.searchParams.get('code_challenge_method'), 'S256');
    assert.equal(location.searchParams.get('scope'), 'openid email profile');
  } else assert.equal(location.searchParams.get('scope'), 'public_profile,email');
  const cookie = cookieOf(res, `oauth_${provider}`);
  assert.ok(cookie);
  assert.match(res.headers.get('set-cookie')!, /HttpOnly/);
  assert.match(res.headers.get('set-cookie')!, /SameSite=Lax/);
  assert.match(res.headers.get('set-cookie')!, /Max-Age=600/);
  assert.ok(res.headers.get('set-cookie')!.includes(`Path=/api/v1/auth/oauth/${provider}/callback`));
  return { cookie, state: location.searchParams.get('state')!, provider };
};
const callback = (flow: Awaited<ReturnType<typeof start>>, query = 'code=test-code') =>
  request(`/oauth/${flow.provider}/callback?state=${flow.state}&${query}`, flow.cookie);
const expectError = (res: Response, code: string) => {
  assert.equal(res.status, 302);
  assert.equal(res.headers.get('location'), `http://localhost:3000/auth/callback?error=${code}`);
  assert.equal(cookieOf(res, 'auth_token'), '');
};
const success = async (res: Response) => {
  assert.equal(res.status, 302);
  assert.equal(res.headers.get('location'), 'http://localhost:3000/auth/callback');
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.equal(res.headers.get('referrer-policy'), 'no-referrer');
  const cookie = cookieOf(res, 'auth_token');
  assert.ok(cookie);
  const header = res.headers.getSetCookie().find(c => c.startsWith('auth_token='))!;
  assert.match(header, /HttpOnly/); assert.match(header, /SameSite=Lax/);
  assert.match(header, /Path=\/api\/v1;/); assert.match(header, /Max-Age=604800/);
  if (config.cookie.secure) assert.match(header, /Secure/);
  const me = await request('/me', cookie);
  assert.equal(me.status, 200);
  const data = await me.json() as any;
  assert.ok(!/googleSubject|facebookSubject|passwordHash|access_token/.test(JSON.stringify(data)));
  return { cookie, session: data.data };
};
globalThis.fetch = async (input, init) => {
  const target = new URL(String(input));
  assert.ok(['oauth2.googleapis.com', 'openidconnect.googleapis.com', 'graph.facebook.com'].includes(target.hostname), 'No unmocked external HTTP');
  calls++;
  assert.equal(init?.redirect, 'error');
  assert.ok(init?.signal);
  if (target.pathname.endsWith('/token') || target.pathname.endsWith('/oauth/access_token')) {
    assert.equal(init?.method, 'POST');
    assert.equal(target.searchParams.has('client_secret'), false);
    const body = new URLSearchParams(String(init?.body));
    assert.equal(body.get('code'), 'test-code');
    if (target.hostname === 'oauth2.googleapis.com') {
      assert.equal(createHash('sha256').update(body.get('code_verifier')!).digest('base64url'), expectedChallenge);
    }
    return Response.json(tokenFailure ? { error: 'invalid_grant' } : { access_token: 'provider-token', token_type: 'Bearer' }, { status: tokenFailure ? 400 : 200 });
  }
  assert.equal((init?.headers as Record<string, string>).Authorization, 'Bearer provider-token');
  if (target.hostname === 'graph.facebook.com') {
    assert.equal(target.searchParams.get('fields'), 'id,name,email');
    assert.ok(target.searchParams.get('appsecret_proof'));
  }
  return Response.json(profileFailure ? { error: 'provider-error' } : profile, { status: profileFailure ? 500 : 200 });
};
try {
  await migrate(db, { migrationsFolder: fileURLToPath(new URL('../drizzle', import.meta.url)) });
  await db.insert(roles).values(['ADMIN', 'MANAGER', 'PT', 'CUSTOMER'].map(roleName => ({ roleName })));
  const { app } = await import('../src/app.js');
  server = app.listen(0, '127.0.0.1'); await once(server, 'listening');
  base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  await run('providers and disabled/unsupported provider redirects', async () => {
    assert.deepEqual(await (await request('/oauth/providers')).json(), { success: true, data: { google: true, facebook: true } });
    for (const provider of ['google', 'facebook'] as const) {
      const secret = config.oauth[provider].clientSecret;
      config.oauth[provider].clientSecret = '';
      try {
        assert.deepEqual(await (await request('/oauth/providers')).json(), { success: true, data: { google: provider !== 'google', facebook: provider !== 'facebook' } });
        expectError(await request(`/oauth/${provider}/start`), 'OAUTH_NOT_CONFIGURED');
        expectError(await request(`/oauth/${provider}/callback?code=ignored`), 'OAUTH_NOT_CONFIGURED');
      } finally { config.oauth[provider].clientSecret = secret; }
    }
    expectError(await request('/oauth/unknown/start'), 'OAUTH_FAILED');
  });
  let googleId = '', googleCookie = '';
  await run('Google creates Customer + profile, NULL password and verified email', async () => {
    profile = { sub: 'google-new', email: '  GOOGLE@oauth.test ', email_verified: true, name: 'Nguyễn Minh An' };
    const { session, cookie } = await success(await callback(await start()));
    googleId = session.user_id; googleCookie = cookie;
    assert.deepEqual(session.roles, ['CUSTOMER']);
    assert.equal(session.profile.full_name, 'Nguyễn Minh An');
    assert.equal(session.email, 'google@oauth.test');
    assert.equal(session.must_change_password, false);
    assert.ok(session.email_verified_at);
    const [row] = await db.select().from(users).where(eq(users.userId, googleId));
    assert.equal(row.passwordHash, null); assert.equal(row.googleSubject, 'google-new');
  });
  await run('same subject wins over changed/missing email; no duplicate account/profile/role', async () => {
    profile = { sub: 'google-new', name: 'Changed' };
    assert.equal((await success(await callback(await start()))).session.user_id, googleId);
    assert.equal((await db.select().from(userProfiles).where(eq(userProfiles.userId, googleId))).length, 1);
    assert.equal((await db.select().from(userRoles).where(eq(userRoles.userId, googleId))).length, 1);
  });
  await run('OAuth-only password login and change password both fail safely', async () => {
    const login = await request('/login', '', { email: 'google@oauth.test', password: 'Password@123' });
    assert.equal(login.status, 401);
    assert.equal((await login.json() as any).error.code, 'INVALID_CREDENTIALS');
    const change = await request('/change-password', googleCookie, { current_password: 'Password@123', new_password: 'Changed@123' });
    assert.equal(change.status, 400);
    assert.equal((await change.json() as any).error.code, 'INVALID_CURRENT_PASSWORD');
  });
  const existingEmail = 'existing@oauth.test', password = 'Password@123';
  let existingId = '';
  await run('normal registration/login and verified Google linking preserve password/profile/gate', async () => {
    const registration = await request('/register', '', { email: existingEmail, password, full_name: 'Trần Bình' });
    assert.equal(registration.status, 201);
    existingId = (await registration.json() as any).data.user_id;
    await db.update(users).set({ mustChangePassword: true }).where(eq(users.userId, existingId));
    profile = { sub: 'google-existing', email: existingEmail, email_verified: true, name: 'Provider Name' };
    const linked = await success(await callback(await start()));
    assert.equal(linked.session.user_id, existingId);
    assert.equal(linked.session.profile.full_name, 'Trần Bình');
    assert.equal(linked.session.must_change_password, true);
    const gated = await realFetch(`${base}/api/v1/users/me/profile`, { headers: { Cookie: linked.cookie } });
    assert.equal((await gated.json() as any).error.code, 'PASSWORD_CHANGE_REQUIRED');
    assert.equal((await request('/login', '', { email: existingEmail, password })).status, 200);
  });
  await run('Google missing/unverified email cannot create/link, including truthy non-boolean', async () => {
    for (const email of ['unverified@oauth.test', existingEmail]) {
      for (const verified of [false, undefined, 'true']) {
        profile = { sub: `bad-${email}`, email, email_verified: verified, name: 'Không xác minh' };
        expectError(await callback(await start()), 'OAUTH_EMAIL_UNVERIFIED');
      }
    }
    profile = { sub: 'no-email', name: 'Missing Email' };
    expectError(await callback(await start()), 'OAUTH_EMAIL_MISSING');
    assert.equal((await db.select().from(users).where(eq(users.email, 'unverified@oauth.test'))).length, 0);
  });
  await run('Facebook new Customer email stays unverified; subsequent login uses app-scoped ID', async () => {
    profile = { id: '123456789', email: 'facebook@oauth.test', name: 'Lê Minh' };
    const first = await success(await callback(await start('facebook')));
    assert.deepEqual(first.session.roles, ['CUSTOMER']);
    assert.equal(first.session.email_verified_at, null);
    profile = { id: '123456789', name: 'No Email Now' };
    assert.equal((await success(await callback(await start('facebook')))).session.user_id, first.session.user_id);
  });
  await run('Facebook account verification is NOT email verification, existing-email linking is denied', async () => {
    profile = { id: '987654321', email: existingEmail, name: 'Facebook', verified: true, is_verified: true, email_verified: true };
    expectError(await callback(await start('facebook')), 'OAUTH_EMAIL_UNVERIFIED');
    profile = { id: '987654321', name: 'Facebook' };
    expectError(await callback(await start('facebook')), 'OAUTH_EMAIL_MISSING');
  });
  await run('missing/wrong state, forged/missing cookie and provider mixup fail before provider HTTP', async () => {
    const before = calls;
    expectError(await request('/oauth/google/callback?code=test-code'), 'OAUTH_FAILED');
    const flow = await start();
    expectError(await request('/oauth/google/callback?state=wrong&code=test-code', flow.cookie), 'OAUTH_FAILED');
    expectError(await request(`/oauth/google/callback?state=${flow.state}&code=test-code`), 'OAUTH_FAILED');
    expectError(await callback({ ...flow, cookie: 'oauth_google=forged' }), 'OAUTH_FAILED');
    expectError(await callback({ ...flow, provider: 'facebook', cookie: flow.cookie.replace('oauth_google=', 'oauth_facebook=') }), 'OAUTH_FAILED');
    expectError(await callback(flow, 'code=test-code&state=duplicate'), 'OAUTH_FAILED');
    assert.equal(calls, before);
  });
  await run('denial validates state first, clears cookie and does not echo provider details', async () => {
    const before = calls, flow = await start();
    const denied = await callback(flow, 'error=access_denied&error_description=secret');
    expectError(denied, 'OAUTH_DENIED');
    assert.match(denied.headers.get('set-cookie')!, /Max-Age=0/);
    expectError(await callback({ ...flow, cookie: '' }, 'error=access_denied'), 'OAUTH_FAILED');
    expectError(await callback(await start(), 'error=server_error'), 'OAUTH_FAILED');
    assert.equal(calls, before);
  });
  await run('token/profile errors fail closed; browser clearing prevents subsequent callback', async () => {
    tokenFailure = true; expectError(await callback(await start()), 'OAUTH_FAILED'); tokenFailure = false;
    profileFailure = true; expectError(await callback(await start()), 'OAUTH_FAILED'); profileFailure = false;
    profile = { sub: 'google-new' };
    const flow = await start(), res = await callback(flow);
    await success(res);
    assert.match(res.headers.getSetCookie().find(c => c.startsWith('oauth_google='))!, /Max-Age=0/);
    const before = calls;
    expectError(await callback({ ...flow, cookie: '' }), 'OAUTH_FAILED');
    assert.equal(calls, before);
  });
  await run('INACTIVE/SUSPENDED accounts never receive a session, including first link', async () => {
    for (const status of ['INACTIVE', 'SUSPENDED']) {
      await db.update(users).set({ status }).where(eq(users.userId, googleId));
      profile = { sub: 'google-new' };
      expectError(await callback(await start()), 'ACCOUNT_DEACTIVATED');
      profile = { sub: `new-${status}`, email: 'google@oauth.test', email_verified: true, name: 'Locked' };
      expectError(await callback(await start()), 'ACCOUNT_DEACTIVATED');
    }
    await db.update(users).set({ status: 'ACTIVE' }).where(eq(users.userId, googleId));
  });
  await run('different verified subject cannot overwrite existing binding', async () => {
    profile = { sub: 'different-google', email: existingEmail, email_verified: true, name: 'Different' };
    expectError(await callback(await start()), 'OAUTH_FAILED');
    const [row] = await db.select().from(users).where(eq(users.userId, existingId));
    assert.equal(row.googleSubject, 'google-existing');
  });
  await run('invalid provider profile does not create partial account records', async () => {
    profile = { sub: 'invalid-profile', email: 'invalid-profile@oauth.test', email_verified: true, name: '' };
    expectError(await callback(await start()), 'OAUTH_FAILED');
    assert.equal((await db.select().from(users).where(eq(users.email, 'invalid-profile@oauth.test'))).length, 0);
  });
  await run('profile insert failure rolls back users and Customer assignment atomically', async () => {
    await pool.query(`CREATE FUNCTION oauth_test_reject_profile() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN IF NEW.full_name = 'Rollback Fixture' THEN RAISE EXCEPTION 'test rollback'; END IF; RETURN NEW; END $$;
      CREATE TRIGGER oauth_test_reject_profile BEFORE INSERT ON user_profiles
      FOR EACH ROW EXECUTE FUNCTION oauth_test_reject_profile();`);
    try {
      profile = { sub: 'rollback-subject', email: 'rollback@oauth.test', email_verified: true, name: 'Rollback Fixture' };
      expectError(await callback(await start()), 'OAUTH_FAILED');
      assert.equal((await db.select().from(users).where(eq(users.email, 'rollback@oauth.test'))).length, 0);
    } finally {
      await pool.query('DROP TRIGGER oauth_test_reject_profile ON user_profiles; DROP FUNCTION oauth_test_reject_profile();');
    }
  });
  await run('concurrent same-identity creation converges; different subjects never replace each other', async () => {
    const { authService } = await import('../src/services/auth.service.js');
    const identity = { provider: 'google' as const, subject: 'concurrent-google', email: 'concurrent@oauth.test', emailVerified: true, name: 'Concurrent User' };
    const sessions = await Promise.all(Array.from({ length: 4 }, () => authService.loginWithOAuth(identity)));
    assert.equal(new Set(sessions.map(s => s.session.user_id)).size, 1);
    const [row] = await db.select().from(users).where(eq(users.email, identity.email));
    assert.equal((await db.select().from(userProfiles).where(eq(userProfiles.userId, row.userId))).length, 1);
    assert.equal((await db.select().from(userRoles).where(eq(userRoles.userId, row.userId))).length, 1);
    const conflict = await Promise.allSettled(['subject-a', 'subject-b'].map(subject =>
      authService.loginWithOAuth({ ...identity, subject, email: 'concurrent-other@oauth.test' })));
    assert.equal(conflict.filter(result => result.status === 'fulfilled').length, 1);
    assert.equal(conflict.filter(result => result.status === 'rejected').length, 1);
  });
  await run('expired signed cookie is rejected over HTTP before exchange', async () => {
    const { createOAuthState, OAUTH_STATE_TTL } = await import('../src/utils/oauth-state.js');
    const expired = createOAuthState('google', config.jwt.secret, Date.now() - OAUTH_STATE_TTL - 1000);
    const before = calls;
    expectError(await callback({ provider: 'google', state: expired.state, cookie: `oauth_google=${expired.cookie}` }), 'OAUTH_FAILED');
    assert.equal(calls, before);
  });
  console.log(`PASS: ${checks} OAuth full-app HTTP/DB groups (mocked providers, disposable database).`);
} finally {
  globalThis.fetch = realFetch;
  if (server) await new Promise<void>(resolve => server!.close(() => resolve()));
  await pool.end();
  assert.match(name, /^oauth_test_[a-f0-9]{32}$/);
  await admin.query(`DROP DATABASE "${name}"`); await admin.end();
}
