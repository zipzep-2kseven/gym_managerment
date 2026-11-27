import { Link, useLocation } from 'react-router-dom';
import { APP_NAME } from '@multi-gym/shared';
import { useAuth } from '../hooks/useAuth';
import { useI18n } from '../i18n/I18nProvider';
import type { Messages } from '../i18n/messages';
import { workspacePath } from '../utils/workspace';
import { Brand } from './Brand';
import { LangToggle } from './LangToggle';

const LINKS = [
  { name: 'home', to: '/' },
  { name: 'gyms', to: '/gyms' }
] as const;

const GUEST_LINKS = [
  ...LINKS,
  { name: 'roles', to: '/#roles' },
  { name: 'steps', to: '/#steps' }
] as const;

const [brandHead, brandTail] = APP_NAME.split('-');

type Shortcut = { name: keyof Messages['work']; to: string };

// Same destinations and names the old public header listed per role, in workspace order.
const SHORTCUTS: Record<string, Shortcut[]> = {
  ADMIN: [
    { name: 'dashboard', to: '/admin/dashboard' },
    { name: 'adminGyms', to: '/admin/gyms' },
    { name: 'adminReviews', to: '/admin/reviews' },
    { name: 'adminUsers', to: '/admin/users' }
  ],
  MANAGER: [
    { name: 'dashboard', to: '/manager/dashboard' },
    { name: 'consultations', to: '/manager/consultations' },
    { name: 'managerReports', to: '/manager/reports' },
    { name: 'managerPt', to: '/manager/pt' },
    { name: 'managerGym', to: '/manager/gym' }
  ],
  PT: [
    { name: 'dashboard', to: '/pt/dashboard' },
    { name: 'ptProfile', to: '/pt/profile' },
    { name: 'myPt', to: '/my-pt' }
  ],
  CUSTOMER: [
    { name: 'dashboard', to: '/dashboard' },
    { name: 'memberships', to: '/memberships' },
    { name: 'myPt', to: '/my-pt' },
    { name: 'reports', to: '/reports' }
  ]
};

function shortcutsFor(roles: string[]) {
  const primary = workspacePath(roles);
  const seen = new Set<string>([primary]);
  return Object.entries(SHORTCUTS)
    .filter(([role]) => roles.includes(role))
    .flatMap(([, links]) => links)
    .filter(({ to }) => !seen.has(to) && seen.add(to));
}

export function SiteHeader({ shortcuts = false }: { shortcuts?: boolean }) {
  const { t } = useI18n();
  const { user, status, logout } = useAuth();
  const { pathname, hash } = useLocation();
  const current = pathname + hash;
  const signedIn = status === 'authenticated';
  const settled = status !== 'loading';
  const workLinks = shortcuts && signedIn ? shortcutsFor(user?.roles ?? []) : [];
  const managedGym = user?.active_gym_assignments?.find((item) => item.assignment_type === 'MANAGER')?.gym_name;

  return (
    <>
      <header className="site-header">
        {shortcuts ? (
          // The public shell keeps the legacy `gym-brand` hook next to the shared brand styling.
          <Link className="site-brand gym-brand" to="/" aria-label={APP_NAME}>
            {brandHead}-<span>{brandTail}</span>
          </Link>
        ) : (
          <Brand />
        )}
        <nav className="site-nav" aria-label={t.nav.label}>
          {(settled && !signedIn ? GUEST_LINKS : LINKS).map(({ name, to }) => (
            <Link key={name} className="label" to={to} aria-current={current === to ? 'page' : undefined}>
              {t.nav[name]}
            </Link>
          ))}
          {settled && !signedIn && (
            <Link className="label" to="/login" aria-current={pathname === '/login' ? 'page' : undefined}>
              {t.tabs.login}
            </Link>
          )}
        </nav>
        <div className="site-header__actions">
          <LangToggle />
          {settled && !signedIn && (
            <Link className="site-header__cta" to="/register">
              {t.tabs.register}
            </Link>
          )}
          {signedIn && (
            <div className="site-header__session">
              <Link className="site-header__user" to="/profile">
                {user?.profile?.full_name || t.nav.profile}
              </Link>
              <Link className="site-header__cta" to={workspacePath(user?.roles)}>
                {t.nav.workspace}
              </Link>
              <button className="site-header__quiet" type="button" onClick={() => void logout()}>
                {t.nav.logout}
              </button>
            </div>
          )}
        </div>
      </header>
      {(workLinks.length > 0 || (shortcuts && managedGym)) && (
        <nav className="site-workbar" aria-label={t.nav.shortcuts}>
          {managedGym && <span className="label site-workbar__scope">{managedGym}</span>}
          {workLinks.map(({ name, to }) => (
            <Link key={to} className="label" to={to}>
              {t.work[name]}
            </Link>
          ))}
        </nav>
      )}
    </>
  );
}
