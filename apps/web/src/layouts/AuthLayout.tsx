import React from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { APP_NAME } from '@multi-gym/shared';
import { useI18n } from '../i18n/I18nProvider';
import { SiteLayout } from './SiteLayout';
import '../styles/auth.css';

const TABS = [
  { name: 'login', to: '/login' },
  { name: 'register', to: '/register' }
] as const;

export const AuthLayout: React.FC = () => {
  const { t } = useI18n();
  const { pathname, state } = useLocation();
  const tab = TABS.find(({ to }) => to === pathname);
  const hero = tab ? t.hero : t.password;

  return (
    <SiteLayout>
      <section className="auth-hero">
        <nav className="site-crumbs label" aria-label={t.nav.breadcrumb}>
          <Link to="/">{t.nav.home}</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{tab ? t.tabs[tab.name] : t.password.crumb}</span>
        </nav>
        <h1 className="auth-hero__title">
          {hero.title.map((line) => (
            <span key={line}>{line}</span>
          ))}
        </h1>
        <p className="auth-hero__lede">{hero.lede}</p>
      </section>

      <div className="auth-body">
        <main className="auth-panel">
          {tab && (
            <nav className="auth-tabs" aria-label={t.tabs.label}>
              {TABS.map(({ name, to }) => (
                <Link
                  key={name}
                  className="label"
                  to={to}
                  state={{ from: (state as { from?: unknown } | null)?.from, keepScroll: true }}
                  aria-current={tab.name === name ? 'page' : undefined}
                >
                  {t.tabs[name]}
                </Link>
              ))}
            </nav>
          )}
          <div className="auth-panel__content">
            <Outlet />
          </div>
        </main>

        <aside className="auth-side">
          {tab ? (
            <>
              <section className="auth-tape">
                <div className="auth-tape__head">
                  <h2>{t.steps.title}</h2>
                  <p className="label">{APP_NAME}</p>
                </div>
                <ol>
                  {t.steps.items.map((step, index) => (
                    <li
                      className="auth-tape__row"
                      key={step.name}
                      aria-current={tab.name === 'register' && index === 0 ? 'step' : undefined}
                    >
                      <div>
                        <span className="label">{step.name}</span>
                        <p>{step.text}</p>
                      </div>
                      <span className="auth-tape__num">{String(index + 1).padStart(2, '0')}</span>
                    </li>
                  ))}
                </ol>
              </section>
              <section className="auth-note">
                <h2>{t.note.title}</h2>
                <p>{t.note.text}</p>
              </section>
            </>
          ) : (
            <section className="auth-note">
              <h2>{t.password.noteTitle}</h2>
              <p>{t.password.noteText}</p>
            </section>
          )}
        </aside>
      </div>
    </SiteLayout>
  );
};

export default AuthLayout;
