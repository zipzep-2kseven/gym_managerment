import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';

/**
 * Records what the page's own requests did.
 * - badResponses: any `/api/` response that is 5xx or not JSON.
 * - unexplainedFailures: failed requests, except the one cancellation React StrictMode
 *   causes in dev (effects mount twice, the first query fetch is aborted and its
 *   duplicate succeeds): a same-origin GET that ended with net::ERR_ABORTED AND has a
 *   2xx response for the same method + URL. Anything else (refused, unreachable, an
 *   abort with no successful twin, any non-GET) is reported.
 */
function watchApi(page: Page, origin: string) {
  const failed: { method: string; url: string; error: string }[] = [];
  const succeeded = new Set<string>();
  const badResponses: string[] = [];
  page.on('requestfailed', request => {
    failed.push({ method: request.method(), url: request.url(), error: request.failure()?.errorText ?? 'unknown' });
  });
  page.on('response', response => {
    const method = response.request().method();
    const status = response.status();
    if (status >= 200 && status < 300) succeeded.add(`${method} ${response.url()}`);
    if (!new URL(response.url()).pathname.startsWith('/api/')) return;
    const contentType = response.headers()['content-type'] ?? '';
    if (status >= 500 || !contentType.includes('application/json')) {
      badResponses.push(`${status} [${contentType}] ${method} ${response.url()}`);
    }
  });
  return {
    badResponses,
    unexplainedFailures: () =>
      failed
        .filter(({ method, url, error }) => !(
          error === 'net::ERR_ABORTED' &&
          method === 'GET' &&
          new URL(url).origin === origin &&
          succeeded.has(`${method} ${url}`)
        ))
        .map(({ method, url, error }) => `${error} ${method} ${url}`),
  };
}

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
    const api = watchApi(page, origin);
    try {
      await sessionJourney(page, context, origin);
    } finally {
      // Soft: reported next to whichever step failed first (a dead proxy target answers
      // HTTP 500 text/plain without any requestfailed event).
      expect.soft(api.badResponses, 'every /api/ response is JSON and not 5xx').toEqual([]);
    }
    // Late StrictMode duplicates may still be in flight right after the reload.
    await expect.poll(api.unexplainedFailures).toEqual([]);
    console.log(`PASS ${origin}: providers 200; login 401; register 201; login/me 200 after reload; HttpOnly HTTP cookie persisted`);
  });
}

async function sessionJourney(page: Page, context: BrowserContext, origin: string) {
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

// Report and gallery photos are plain <img> URLs built by the services, not fetches made
// by the API client. With VITE_API_BASE_URL empty they must stay on the page's origin
// (a remote user can only reach the web port). The API is mocked here; what is under
// test is the URL the browser is told to load.
const PNG_1X1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const photoGym = '10000000-0000-4000-8000-000000000001';
const photoReport = '50000000-0000-4000-8000-000000000001';
const photoImage = '60000000-0000-4000-8000-000000000001';
const photoPagination = { page: 1, pageSize: 20, totalItems: 1, totalPages: 1, hasNextPage: false, hasPreviousPage: false };

for (const origin of ['http://localhost:3100', 'http://192.168.1.27:3100']) {
  for (const photo of [
    {
      name: 'report photo',
      page: '/reports',
      alt: 'Ảnh do người gửi cung cấp',
      file: `/api/v1/reports/${photoReport}/image`,
      session: { user_id: 'customer', roles: ['CUSTOMER'], status: 'ACTIVE', active_gym_assignments: [], must_change_password: false },
    },
    {
      name: 'gallery photo',
      page: '/manager/gallery',
      alt: 'Khu tập sức mạnh',
      file: `/api/v1/gyms/${photoGym}/management/images/${photoImage}/file`,
      session: { user_id: 'manager', roles: ['MANAGER'], status: 'ACTIVE', active_gym_assignments: [{ assignment_type: 'MANAGER', gym_id: photoGym }], must_change_password: false },
    },
  ]) {
    test(`${photo.name} is requested from the web origin when VITE_API_BASE_URL is empty: ${origin}`, async ({ page }) => {
      const requested: string[] = [];
      page.on('request', request => requested.push(request.url()));
      await page.route('**/api/v1/**', async route => {
        const url = new URL(route.request().url());
        // Only the web port is reachable, exactly as in the journey above.
        if (url.origin !== origin) return route.abort('connectionrefused');
        const path = url.pathname;
        if (path === photo.file) return route.fulfill({ contentType: 'image/png', body: PNG_1X1 });
        if (path.endsWith('/auth/me')) return route.fulfill({ json: { success: true, data: photo.session } });
        if (path.endsWith('/reports/me')) {
          return route.fulfill({ json: { success: true, pagination: photoPagination, data: [{
            report_id: photoReport, gym_id: photoGym, gym_name: 'Gym Demo', content: 'Máy chạy bộ bị kẹt', status: 'PENDING', has_image: true,
            resolution_note: null, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z', resolved_at: null,
          }] } });
        }
        if (path.endsWith(`/gyms/${photoGym}/management/images`)) {
          return route.fulfill({ json: { success: true, data: [{
            image_id: photoImage, gym_id: photoGym, caption: 'Khu tập sức mạnh', display_order: 1, updated_at: '2026-01-01T00:00:00Z',
          }] } });
        }
        return route.fulfill({ json: { success: true, data: [], pagination: { ...photoPagination, totalItems: 0 } } });
      });

      await page.goto(`${origin}${photo.page}`);
      const image = page.getByAltText(photo.alt, { exact: true });
      await expect(image).toBeVisible();
      expect(await image.evaluate((el: HTMLImageElement) => el.src)).toBe(`${origin}${photo.file}`);
      await expect.poll(() => image.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBe(1);
      // The page also loads a third-party font stylesheet; only API traffic is in question here.
      expect(requested.filter(url => /^https?:/.test(url) && new URL(url).pathname.startsWith('/api/') && new URL(url).origin !== origin)).toEqual([]);
    });
  }
}
