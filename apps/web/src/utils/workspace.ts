const WORKSPACES = [
  ['ADMIN', '/admin/dashboard'],
  ['MANAGER', '/manager/dashboard'],
  ['PT', '/pt/dashboard'],
  ['CUSTOMER', '/dashboard']
] as const;

export function workspacePath(roles: string[] = []) {
  return WORKSPACES.find(([role]) => roles.includes(role))?.[1] ?? '/profile';
}

/**
 * Where to send a user right after they authenticate (login, registration,
 * OAuth callback, or opening a guest-only page while signed in).
 * `routeState` is the router state left by a guard (`{ from: location }`).
 * UX only: the backend still authorises every request.
 */
export function postAuthPath(
  user: { roles: string[]; must_change_password: boolean },
  routeState?: unknown
) {
  if (user.must_change_password) return '/change-password';
  const from = (routeState as { from?: { pathname?: string } } | null | undefined)?.from?.pathname;
  return from || workspacePath(user.roles);
}
