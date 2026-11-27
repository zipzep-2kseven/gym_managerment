import { test, expect, type Page } from '@playwright/test';

// Requirement: after authenticating, each role lands on its own workspace.
// The API is fully mocked (same convention as the *-dashboard specs); nothing
// in this file reaches a real backend.

type Role = 'ADMIN' | 'MANAGER' | 'PT' | 'CUSTOMER';

const NETWORK_MESSAGE_VI = 'Không thể kết nối đến máy chủ. Vui lòng thử lại sau.';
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
}

const mockApi = async (page: Page, { account = session(['CUSTOMER']), signedIn = false, offline }: MockOptions = {}) => {
  let authenticated = signedIn;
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
      authenticated = true;
      return route.fulfill({ status: action === 'login' ? 200 : 201, json: ok(account) });
    }
    // Workspace data is irrelevant here: answer every other call with an empty page.
    return route.fulfill({ json: paged([]) });
  });
};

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
