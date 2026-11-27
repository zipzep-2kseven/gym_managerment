import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';

for (const origin of [
  'http://localhost:3100',
  'http://192.168.1.27:3100',
  'http://100.112.244.40:3100',
]) {
  test(`same-origin auth and HTTP session persistence: ${origin}`, async ({ page, context }) => {
    // If only the web port is forwarded, browser requests to ANY API port must fail.
    // The server-side proxy remains reachable; no API responses are mocked.
    await page.route('**/api/v1/**', async route => {
      if (new URL(route.request().url()).origin !== origin) {
        await route.abort('connectionrefused');
      } else {
        await route.continue();
      }
    });
    const failures: string[] = [];
    // The customer dashboard the user now lands on cancels its own duplicate queries
    // (React StrictMode remount in dev): net::ERR_ABORTED is a client-side cancel, not
    // an unreachable API. Refused/unreachable requests are still collected.
    page.on('requestfailed', request => {
      if (request.failure()?.errorText !== 'net::ERR_ABORTED') failures.push(`${request.method()} ${request.url()}`);
    });
    await page.goto(`${origin}/login`);
    const providers = await page.evaluate(async () => {
      const response = await fetch('/api/v1/auth/oauth/providers');
      return { status: response.status, body: await response.json() };
    });
    expect(providers).toEqual({ status: 200, body: { success: true, data: { google: false, facebook: false } } });
    await expect(page.getByRole('button', { name: /Google/ })).toBeDisabled();
    await expect(page.getByRole('button', { name: /Facebook/ })).toBeDisabled();

    await page.locator('[name=email]').fill(`missing.${randomUUID()}@example.com`);
    await page.locator('[name=password]').fill('DisposableOnly@123');
    const rejected = page.waitForResponse(`${origin}/api/v1/auth/login`);
    await page.locator('button[type=submit]').click();
    const rejectedResponse = await rejected;
    expect(rejectedResponse.status()).toBe(401);
    expect(await rejectedResponse.json()).toMatchObject({ success: false, error: { code: 'INVALID_CREDENTIALS' } });

    await page.goto(`${origin}/register`);
    const email = `proxy.${randomUUID()}@example.com`;
    await page.locator('[name=full_name]').fill('Proxy Browser Customer');
    await page.locator('[name=email]').fill(email);
    await page.locator('[name=password]').fill('DisposableOnly@123');
    const registered = page.waitForResponse(`${origin}/api/v1/auth/register`);
    await page.locator('button[type=submit]').click();
    const registeredResponse = await registered;
    expect(registeredResponse.status()).toBe(201);
    expect(await registeredResponse.json()).toMatchObject({ success: true, data: { email } });
    await expect(page).not.toHaveURL(/\/register$/);
    await expect(page).toHaveURL(`${origin}/dashboard`);
    await context.clearCookies();

    await page.goto(`${origin}/login`);
    await page.locator('[name=email]').fill(email);
    await page.locator('[name=password]').fill('DisposableOnly@123');
    const loggedIn = page.waitForResponse(`${origin}/api/v1/auth/login`);
    await page.locator('button[type=submit]').click();
    expect((await loggedIn).status()).toBe(200);
    await expect(page).not.toHaveURL(/\/login$/);
    await expect(page).toHaveURL(`${origin}/dashboard`);
    await page.reload();
    const session = await page.evaluate(async () => {
      const response = await fetch('/api/v1/auth/me');
      return { status: response.status, body: await response.json() };
    });
    expect(session).toMatchObject({ status: 200, body: { success: true, data: { email } } });
    const cookie = (await context.cookies()).find(value => value.name === 'auth_token');
    // Never serialize cookie values or record traces for authenticated tests.
    expect(cookie).toBeDefined();
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.secure).toBe(false);
    expect(cookie?.sameSite).toBe('Lax');
    expect(cookie?.path).toBe('/api/v1');
    expect(failures).toEqual([]);
    console.log(`PASS ${origin}: providers 200; login 401; register 201; login/me 200 after reload; HttpOnly HTTP cookie persisted`);
  });
}

test('proxy preserves the explicit trusted-origin boundary and ignores spoofed forwarding headers', async ({ request }) => {
  const url = 'http://127.0.0.1:3100/api/v1/auth/logout';
  const trusted = await request.post(url, { headers: { Origin: 'http://192.168.1.27:3100' } });
  expect(trusted.status()).toBe(200);
  const foreignHeaders: Record<string, string>[] = [
    { Origin: 'https://attacker.example' },
    { Origin: 'http://192.168.1.27:3100.attacker.example' },
    { Origin: 'http://192.168.1.27:3101' },
    { Origin: 'null' },
    { Origin: 'https://attacker.example', Host: '127.0.0.1:3100', 'X-Forwarded-Host': 'attacker.example', 'X-Forwarded-Proto': 'https' },
    { Referer: 'https://attacker.example/form' },
    { 'Sec-Fetch-Site': 'same-origin' },
  ];
  for (const headers of foreignHeaders) {
    const rejected = await request.post(url, { headers });
    expect(rejected.status()).toBe(403);
    expect(await rejected.json()).toMatchObject({ success: false, error: { code: 'UNTRUSTED_ORIGIN' } });
    expect(rejected.headers()['set-cookie']).toBeUndefined();
  }
  const referer = await request.post(url, { headers: { Referer: 'http://100.112.244.40:3100/profile' } });
  expect(referer.status()).toBe(200);
  // Vite rejects an unknown Host before reaching Express (not a JSON API error).
  const hostileHost = await request.post(url, { headers: { Host: 'attacker.example', Origin: 'https://attacker.example' } });
  expect(hostileHost.status()).toBe(403);
  expect(hostileHost.headers()['set-cookie']).toBeUndefined();
  // Direct API access must not infer trust from matching Host/forwarded headers either.
  const direct = await request.post('http://127.0.0.1:4103/api/v1/auth/logout', {
    headers: { Host: 'attacker.example', Origin: 'https://attacker.example', 'X-Forwarded-Host': 'attacker.example', 'X-Forwarded-Proto': 'https' },
  });
  expect(direct.status()).toBe(403);
  expect(await direct.json()).toMatchObject({ success: false, error: { code: 'UNTRUSTED_ORIGIN' } });
});

test('disabled OAuth navigations return to the configured proxied web origin', async ({ request }) => {
  for (const provider of ['google', 'facebook']) {
    const response = await request.get(`http://localhost:3100/api/v1/auth/oauth/${provider}/start`, { maxRedirects: 0 });
    expect(response.status()).toBe(302);
    expect(response.headers().location).toBe('http://localhost:3100/auth/callback?error=OAUTH_NOT_CONFIGURED');
    expect(response.headers()['set-cookie']).toBeUndefined();
  }
});
