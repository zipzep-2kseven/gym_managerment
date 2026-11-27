import { test, expect, type Page } from '@playwright/test';

// Requirement: after authenticating, each role lands on its own workspace.
// The API is fully mocked (same convention as the *-dashboard specs); nothing
// in this file reaches a real backend.

type Role = 'ADMIN' | 'MANAGER' | 'PT' | 'CUSTOMER';

const NETWORK_MESSAGE_VI = 'Không thể kết nối đến máy chủ. Vui lòng thử lại sau.';
const UNTRUSTED_ORIGIN_SERVER_TEXT = 'Nguồn gửi yêu cầu không được phép.';
const UNTRUSTED_ORIGIN_MESSAGE = {
  vi: 'Địa chỉ web này chưa được phép đăng nhập; quản trị viên cần thêm địa chỉ vào danh sách nguồn được phép.',
  en: 'This web address is not allowed to sign in yet; the administrator must add it to the allowed origins.',
} as const;
const gymId = '10000000-0000-4000-8000-000000000001';

const ok = (data: unknown) => ({ success: true, data });
const paged = (data: unknown[]) => ({
  success: true,
  data,
  pagination: { page: 1, pageSize: 20, totalItems: 0, totalPages: 1, hasNextPage: false, hasPreviousPage: false },
});

const session = (roles: Role[], mustChangePassword = false) => ({
  user_id: '30000000-0000-4000-8000-000000000001',
  email: 'landing@example.com',
  phone: null,
  email_verified_at: null,
  must_change_password: mustChangePassword,
  status: 'ACTIVE',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  profile: { full_name: 'Người Dùng Thử' },
  roles,
  active_gym_assignments: [
    ...(roles.includes('MANAGER') ? [{ gym_id: gymId, gym_name: 'Gym Bình An', assignment_type: 'MANAGER' }] : []),
    ...(roles.includes('PT') ? [{ gym_id: gymId, gym_name: 'Gym Bình An', assignment_type: 'PT' }] : []),
  ],
});

interface MockOptions {
  /** Session returned by a successful login / registration. */
  account?: ReturnType<typeof session>;
  /** True when the browser already holds a valid session cookie. */
  signedIn?: boolean;
  /** Abort these auth POSTs at the network level (API unreachable). */
  offline?: 'login' | 'register';
  /** Answer login/registration like an API whose CORS_ORIGIN does not list this web address. */
  untrustedOrigin?: boolean;
}

const mockApi = async (
  page: Page,
  { account: initialAccount = session(['CUSTOMER']), signedIn = false, offline, untrustedOrigin = false }: MockOptions = {}
) => {
  let authenticated = signedIn;
  let account = initialAccount;
  await page.route('**/api/v1/**', async route => {
    const path = new URL(route.request().url()).pathname;
    const method = route.request().method();

    if (path.endsWith('/auth/me')) {
      return authenticated
        ? route.fulfill({ json: ok(account) })
        : route.fulfill({ status: 401, json: { success: false, error: { code: 'UNAUTHENTICATED', message: 'Chưa đăng nhập.' } } });
    }
    if (path.endsWith('/auth/oauth/providers')) return route.fulfill({ json: ok({ google: false, facebook: false }) });
    if (method === 'POST' && (path.endsWith('/auth/login') || path.endsWith('/auth/register'))) {
      const action = path.endsWith('/auth/login') ? 'login' : 'register';
      if (offline === action) return route.abort('failed');
      if (untrustedOrigin) {
        return route.fulfill({
          status: 403,
          json: { success: false, error: { code: 'UNTRUSTED_ORIGIN', message: UNTRUSTED_ORIGIN_SERVER_TEXT } },
        });
      }
      authenticated = true;
      return route.fulfill({ status: action === 'login' ? 200 : 201, json: ok(account) });
    }
    if (method === 'POST' && path.endsWith('/auth/logout')) {
      authenticated = false;
      return route.fulfill({ json: ok({ message: 'Đã đăng xuất.' }) });
    }
    // Workspace data is irrelevant here: answer every other call with an empty page.
    return route.fulfill({ json: paged([]) });
  });
  return {
    /** The next successful login/registration answers with this account. */
    useAccount: (next: ReturnType<typeof session>) => {
      account = next;
    },
  };
};

const logoutButton = (page: Page) => page.getByRole('button', { name: 'Đăng xuất', exact: true });
const loginRouteState = (page: Page) => page.evaluate(() => (window.history.state as { usr?: unknown } | null)?.usr ?? null);

const submitLogin = async (page: Page) => {
  await page.locator('input[name="email"]').fill('landing@example.com');
  await page.locator('input[name="password"]').fill('Password@12345');
  await page.locator('button[type="submit"]').click();
};

const submitRegister = async (page: Page) => {
  await page.locator('input[name="full_name"]').fill('Người Dùng Thử');
  await page.locator('input[name="email"]').fill('landing@example.com');
  await page.locator('input[name="password"]').fill('Password@12345');
  await page.locator('button[type="submit"]').click();
};

const expectPath = async (page: Page, path: string) => {
  await expect(page).toHaveURL(`http://127.0.0.1:3113${path}`);
  // The workspace must actually open for this user (frontend guard did not refuse).
  await expect(page.getByRole('heading', { name: 'Không có quyền truy cập' })).toHaveCount(0);
};

const WORKSPACES: [Role, string][] = [
  ['ADMIN', '/admin/dashboard'],
  ['MANAGER', '/manager/dashboard'],
  ['PT', '/pt/dashboard'],
  ['CUSTOMER', '/dashboard'],
];

test.describe('Password login lands on the role workspace', () => {
  for (const [role, path] of WORKSPACES) {
    test(`${role} -> ${path}`, async ({ page }) => {
      await mockApi(page, { account: session([role]) });
      await page.goto('/login');
      await submitLogin(page);
      await expectPath(page, path);
    });
  }

  const multiRole: [Role[], string][] = [
    [['CUSTOMER', 'PT'], '/pt/dashboard'],
    [['CUSTOMER', 'PT', 'MANAGER'], '/manager/dashboard'],
    [['CUSTOMER', 'PT', 'MANAGER', 'ADMIN'], '/admin/dashboard'],
  ];
  for (const [roles, path] of multiRole) {
    test(`multi-role ${roles.join('+')} follows priority -> ${path}`, async ({ page }) => {
      await mockApi(page, { account: session(roles) });
      await page.goto('/login');
      await submitLogin(page);
      await expectPath(page, path);
    });
  }

  test('must_change_password still wins over the workspace', async ({ page }) => {
    await mockApi(page, { account: session(['ADMIN'], true) });
    await page.goto('/login');
    await submitLogin(page);
    await expectPath(page, '/change-password');
  });

  test('deep link: a guest sent to login from a protected page returns there', async ({ page }) => {
    await mockApi(page, { account: session(['ADMIN']) });
    await page.goto('/profile');
    await expect(page).toHaveURL(/\/login$/);
    await submitLogin(page);
    await expectPath(page, '/profile');
  });

  test('deep link does not bypass the forced password change', async ({ page }) => {
    await mockApi(page, { account: session(['MANAGER'], true) });
    await page.goto('/profile');
    await expect(page).toHaveURL(/\/login$/);
    await submitLogin(page);
    await expectPath(page, '/change-password');
  });
});

test('Registration lands on the customer dashboard', async ({ page }) => {
  await mockApi(page, { account: session(['CUSTOMER']) });
  await page.goto('/register');
  await submitRegister(page);
  await expectPath(page, '/dashboard');
});

test.describe('OAuth callback', () => {
  for (const [role, path] of WORKSPACES) {
    test(`success as ${role} -> ${path}`, async ({ page }) => {
      await mockApi(page, { account: session([role]), signedIn: true });
      await page.goto('/auth/callback');
      await expectPath(page, path);
    });
  }

  test('must_change_password still goes to /change-password', async ({ page }) => {
    await mockApi(page, { account: session(['PT'], true), signedIn: true });
    await page.goto('/auth/callback');
    await expectPath(page, '/change-password');
  });
});

test.describe('Already signed in', () => {
  for (const [role, path] of WORKSPACES) {
    test(`${role} opening /login is sent to ${path}`, async ({ page }) => {
      await mockApi(page, { account: session([role]), signedIn: true });
      await page.goto('/login');
      await expectPath(page, path);
    });
  }

  test('MANAGER opening /register is sent to /manager/dashboard', async ({ page }) => {
    await mockApi(page, { account: session(['MANAGER']), signedIn: true });
    await page.goto('/register');
    await expectPath(page, '/manager/dashboard');
  });

  test('"/" itself is not redirected for a signed-in user', async ({ page }) => {
    await mockApi(page, { account: session(['ADMIN']), signedIn: true });
    await page.goto('/');
    await expect(page.locator('#gym-main')).toBeVisible();
    await expectPath(page, '/');
  });
});

test.describe('Network failure shows the translated message, not the browser text', () => {
  test('login', async ({ page }) => {
    await mockApi(page, { offline: 'login' });
    await page.goto('/login');
    await submitLogin(page);
    const alert = page.getByTestId('login-error-alert');
    await expect(alert).toHaveText(NETWORK_MESSAGE_VI);
    await expect(page.locator('body')).not.toContainText('Failed to fetch');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('register', async ({ page }) => {
    await mockApi(page, { offline: 'register' });
    await page.goto('/register');
    await submitRegister(page);
    const alert = page.getByTestId('register-error-alert');
    await expect(alert).toHaveText(NETWORK_MESSAGE_VI);
    await expect(page.locator('body')).not.toContainText('Failed to fetch');
    await expect(page).toHaveURL(/\/register$/);
  });
});

test.describe('Explicit logout forgets the page the user was on', () => {
  test('CUSTOMER logs out on /dashboard, ADMIN signs in next -> /admin/dashboard', async ({ page }) => {
    const api = await mockApi(page, { account: session(['CUSTOMER']) });
    await page.goto('/login');
    await submitLogin(page);
    await expectPath(page, '/dashboard');

    await logoutButton(page).click();
    await expect(page).toHaveURL(/\/login$/);
    expect(await loginRouteState(page)).toBeNull();

    api.useAccount(session(['ADMIN']));
    await submitLogin(page);
    await expectPath(page, '/admin/dashboard');
  });

  test('the forgotten page does not come back after reloading /login', async ({ page }) => {
    const api = await mockApi(page, { account: session(['CUSTOMER']) });
    await page.goto('/login');
    await submitLogin(page);
    await expectPath(page, '/dashboard');

    await logoutButton(page).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.reload();
    api.useAccount(session(['MANAGER']));
    await submitLogin(page);
    await expectPath(page, '/manager/dashboard');
  });

  test('same CUSTOMER logs out on /payments and signs in again -> /dashboard', async ({ page }) => {
    await mockApi(page, { account: session(['CUSTOMER']), signedIn: true });
    await page.goto('/payments');
    await expectPath(page, '/payments');

    await logoutButton(page).click();
    await expect(page).toHaveURL(/\/login$/);
    await submitLogin(page);
    await expectPath(page, '/dashboard');
  });

  test('logout on /profile -> next login opens the role workspace', async ({ page }) => {
    await mockApi(page, { account: session(['PT']), signedIn: true });
    await page.goto('/profile');
    await expectPath(page, '/profile');

    await logoutButton(page).click();
    await expect(page).toHaveURL(/\/login$/);
    expect(await loginRouteState(page)).toBeNull();
    await submitLogin(page);
    await expectPath(page, '/pt/dashboard');
  });

  // /change-password shows two logout buttons: the public header's and the form footer's.
  for (const region of ['main', 'banner'] as const) {
    test(`logout on /change-password (${region} button) -> next login opens the role workspace`, async ({ page }) => {
      await mockApi(page, { account: session(['ADMIN']), signedIn: true });
      await page.goto('/change-password');
      await expectPath(page, '/change-password');

      await page.getByRole(region).getByRole('button', { name: 'Đăng xuất', exact: true }).click();
      await expect(page).toHaveURL(/\/login$/);
      expect(await loginRouteState(page)).toBeNull();
      await submitLogin(page);
      await expectPath(page, '/admin/dashboard');
    });
  }

  test('logout on the public "/" page stays there', async ({ page }) => {
    await mockApi(page, { account: session(['CUSTOMER']), signedIn: true });
    await page.goto('/');
    await logoutButton(page).click();
    await expect(page.getByRole('link', { name: 'Đăng nhập', exact: true }).first()).toBeVisible();
    await expectPath(page, '/');
  });

  test('after logging out on "/", being sent to login from a protected page (in-app) still returns there', async ({ page }) => {
    await mockApi(page, { account: session(['CUSTOMER']), signedIn: true });
    await page.goto('/');
    await logoutButton(page).click();
    await expect(page.getByRole('link', { name: 'Đăng nhập', exact: true }).first()).toBeVisible();

    // Client-side navigation (no reload) to a protected route, as an in-app link would do.
    await page.evaluate(() => {
      window.history.pushState(null, '', '/payments');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    await expect(page).toHaveURL(/\/login$/);
    expect(await loginRouteState(page)).toMatchObject({ from: { pathname: '/payments' } });
    await submitLogin(page);
    await expectPath(page, '/payments');
  });

  test('deep link still works after an earlier logout: opening /payments as a guest returns there', async ({ page }) => {
    await mockApi(page, { account: session(['CUSTOMER']) });
    await page.goto('/login');
    await submitLogin(page);
    await expectPath(page, '/dashboard');
    await logoutButton(page).click();
    await expect(page).toHaveURL(/\/login$/);

    await page.goto('/payments');
    await expect(page).toHaveURL(/\/login$/);
    expect(await loginRouteState(page)).toMatchObject({ from: { pathname: '/payments' } });
    await submitLogin(page);
    await expectPath(page, '/payments');
  });

  test('expired session on first load of /change-password returns there after login', async ({ page }) => {
    await mockApi(page, { account: session(['CUSTOMER']) });
    await page.goto('/change-password');
    await expect(page).toHaveURL(/\/login$/);
    await submitLogin(page);
    await expectPath(page, '/change-password');
  });
});

test.describe('Origin not allow-listed by the API shows a translated, actionable message', () => {
  for (const lang of ['vi', 'en'] as const) {
    for (const [form, submit] of [['login', submitLogin], ['register', submitRegister]] as const) {
      test(`${form} (${lang})`, async ({ page }) => {
        await page.addInitScript(value => localStorage.setItem('multi-gym.lang', value), lang);
        await mockApi(page, { untrustedOrigin: true });
        await page.goto(`/${form}`);
        await submit(page);
        await expect(page.getByTestId(`${form}-error-alert`)).toHaveText(UNTRUSTED_ORIGIN_MESSAGE[lang]);
        await expect(page.locator('body')).not.toContainText(UNTRUSTED_ORIGIN_SERVER_TEXT);
        await expect(page).toHaveURL(new RegExp(`/${form}$`));
      });
    }
  }
});
