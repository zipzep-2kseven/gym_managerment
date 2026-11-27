import { Link } from 'react-router-dom';
import { APP_NAME } from '@multi-gym/shared';
import { useAuth } from '../hooks/useAuth';
import { useI18n } from '../i18n/I18nProvider';
import { workspacePath } from '../utils/workspace';
import { Brand } from './Brand';

export function SiteFooter() {
  const { t } = useI18n();
  const { user, isAuthenticated } = useAuth();
  const columns = [
    {
      title: t.footer.platform,
      links: [
        { text: t.nav.home, to: '/' },
        { text: t.nav.gyms, to: '/gyms' },
        ...(isAuthenticated
          ? []
          : [
              { text: t.nav.roles, to: '/#roles' },
              { text: t.nav.steps, to: '/#steps' }
            ])
      ]
    },
    {
      title: t.nav.account,
      links: isAuthenticated
        ? [
            { text: t.nav.workspace, to: workspacePath(user?.roles) },
            { text: t.nav.profile, to: '/profile' }
          ]
        : [
            { text: t.tabs.login, to: '/login' },
            { text: t.tabs.register, to: '/register' }
          ]
    }
  ];

  return (
    <footer className="site-footer">
      <div className="site-footer__grid">
        <div className="site-footer__about">
          <Brand />
          <p>{t.footer.about}</p>
        </div>
        {columns.map((column) => (
          <nav className="site-footer__col" key={column.title} aria-label={column.title}>
            <h2 className="label">{column.title}</h2>
            {column.links.map((link) => (
              <Link key={link.to} to={link.to}>
                {link.text}
              </Link>
            ))}
          </nav>
        ))}
      </div>
      <p className="site-footer__legal label">© 2026 {APP_NAME}</p>
    </footer>
  );
}
