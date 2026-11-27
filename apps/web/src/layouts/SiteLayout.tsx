import { useEffect, type ReactNode } from 'react';
import { Outlet, useLocation, useNavigationType } from 'react-router-dom';
import { SiteFooter } from '../components/SiteFooter';
import { SiteHeader } from '../components/SiteHeader';
import '../styles/base.css';
import '../styles/forms.css';
import '../styles/site.css';

export function SiteLayout({ children }: { children?: ReactNode }) {
  const { pathname, hash, key, state } = useLocation();
  const navigationType = useNavigationType();
  const keepScroll = Boolean((state as { keepScroll?: boolean } | null)?.keepScroll);

  useEffect(() => {
    const target = hash ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
    if (target) target.scrollIntoView();
    else if (navigationType !== 'POP' && !keepScroll) window.scrollTo(0, 0);
  }, [pathname, hash, key, navigationType, keepScroll]);

  return (
    <div className="fb site-shell">
      <SiteHeader />
      {children ?? <Outlet />}
      <SiteFooter />
    </div>
  );
}
