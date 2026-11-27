import { HomeCta } from '../features/home/HomeCta';
import { HomeHero } from '../features/home/HomeHero';
import { HomeRoles } from '../features/home/HomeRoles';
import { HomeStats } from '../features/home/HomeStats';
import { HomeSteps } from '../features/home/HomeSteps';
import '../styles/home.css';

export function HomePage() {
  return (
    <main className="home">
      <HomeHero />
      <HomeStats />
      <HomeRoles />
      <HomeSteps />
      <HomeCta />
    </main>
  );
}
