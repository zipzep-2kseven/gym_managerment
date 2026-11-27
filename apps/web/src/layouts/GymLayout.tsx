import { Outlet } from 'react-router-dom';
import { SiteLayout } from './SiteLayout';
import '../styles/public.css';

export const GymLayout = () => (
  <SiteLayout skipTo="gym-main">
    <main id="gym-main" tabIndex={-1} className="pub-main">
      <Outlet />
    </main>
  </SiteLayout>
);
