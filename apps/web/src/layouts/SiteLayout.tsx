import { useEffect, type ReactNode } from 'react';
import { Outlet, useLocation, useNavigationType } from 'react-router-dom';
import { SiteFooter } from '../components/SiteFooter';
import { SiteHeader } from '../components/SiteHeader';
import { useI18n } from '../i18n/I18nProvider';
import '../styles/base.css';
import '../styles/forms.css';
import '../styles/site.css';

type Props = {
  children?: ReactNode;
  /** Public shell: skip link to this element id, workspace shortcuts, and scroll reset on path change only. */
  skipTo?: string;
};

export function SiteLayout({ children, skipTo }: Props) {
  const { t } = useI18n();
  const { pathname, hash, key, state } = useLocation();
  const navigationType = useNavigationType();
  const keepScroll = Boolean((state as { keepScroll?: boolean } | null)?.keepScroll);
  // List filters and paging only change the query string; they must not jump the page to the top.
  const visit = skipTo ? pathname : key;

  useEffect(() => {
    const target = hash ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
    if (target) target.scrollIntoView();
    else if (navigationType !== 'POP' && !keepScroll) window.scrollTo(0, 0);
  }, [pathname, hash, visit, navigationType, keepScroll]);

  return (
    <div className="fb site-shell">
      {skipTo && (
        <a className="skip-link" href={`#${skipTo}`}>
          {t.nav.skip}
        </a>
      )}
      <SiteHeader shortcuts={Boolean(skipTo)} />
      {children ?? <Outlet />}
      <SiteFooter />
    </div>
  );
}
