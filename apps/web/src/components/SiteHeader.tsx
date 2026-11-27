import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useI18n } from '../i18n/I18nProvider';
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

export function SiteHeader() {
  const { t } = useI18n();
  const { user, status, logout } = useAuth();
  const { pathname, hash } = useLocation();
  const current = pathname + hash;
  const signedIn = status === 'authenticated';
  const settled = status !== 'loading';

  return (
    <header className="site-header">
      <Brand />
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
          <>
            <Link className="site-header__cta" to={workspacePath(user?.roles)}>
              {t.nav.workspace}
            </Link>
            <button className="site-header__quiet" type="button" onClick={() => void logout()}>
              {t.nav.logout}
            </button>
          </>
        )}
      </div>
    </header>
  );
}
