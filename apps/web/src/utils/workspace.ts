const WORKSPACES = [
  ['ADMIN', '/admin/dashboard'],
  ['MANAGER', '/manager/dashboard'],
  ['PT', '/pt/dashboard'],
  ['CUSTOMER', '/dashboard']
] as const;

export function workspacePath(roles: string[] = []) {
  return WORKSPACES.find(([role]) => roles.includes(role))?.[1] ?? '/profile';
}
