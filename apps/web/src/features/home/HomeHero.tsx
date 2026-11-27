import { Link } from 'react-router-dom';
import { APP_NAME } from '@multi-gym/shared';
import { useI18n } from '../../i18n/I18nProvider';
import { homeMessages } from './homeMessages';

export function HomeHero() {
  const { lang } = useI18n();
  const { hero, tape } = homeMessages[lang];
  return (
    <section className="home-hero">
      <div className="home-hero__copy">
        <p className="label kicker home-hero__kicker">
          {hero.kicker}
          <span>{hero.meta}</span>
        </p>
        <h1 className="home-hero__title">
          {hero.title.map((line) => (
            <span key={line}>{line}</span>
          ))}
        </h1>
        <p className="home-hero__lede">
          <strong>{hero.ledeLead}</strong> {hero.lede}
        </p>
        <div className="home-hero__actions">
          <Link className="home-ticket" to="/register">
            <span className="home-ticket__note">{hero.primaryNote}</span>
            <span className="home-ticket__text">{hero.primary}</span>
          </Link>
          <a className="home-ghost" href="#roles">
            {hero.secondary} <span aria-hidden="true">→</span>
          </a>
        </div>
      </div>

      <aside className="home-tape">
        <div className="home-tape__head">
          <h2>{tape.title}</h2>
          <p className="label">{APP_NAME}</p>
        </div>
        <dl>
          {tape.rows.map((row) => (
            <div className="home-tape__row" key={row.label}>
              <dt className="label">{row.label}</dt>
              <dd>{row.value}</dd>
            </div>
          ))}
        </dl>
      </aside>
    </section>
  );
}
