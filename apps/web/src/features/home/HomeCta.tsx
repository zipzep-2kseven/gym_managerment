import { Link } from 'react-router-dom';
import { APP_NAME } from '@multi-gym/shared';
import { useI18n } from '../../i18n/I18nProvider';
import { homeMessages } from './homeMessages';

export function HomeCta() {
  const { lang } = useI18n();
  const { cta } = homeMessages[lang];
  return (
    <section className="home-cta">
      <span className="home-cta__ghost" aria-hidden="true">
        {APP_NAME}
      </span>
      <div>
        <p className="label kicker">{cta.kicker}</p>
        <h2 className="home-cta__title">
          {cta.title.map((line) => (
            <span key={line}>{line}</span>
          ))}
        </h2>
      </div>
      <div className="home-cta__side">
        <p className="home-cta__text">{cta.text}</p>
        <Link className="button button--quiet home-cta__button" to="/register">
          {cta.button} <span aria-hidden="true">→</span>
        </Link>
        <Link className="home-cta__signin" to="/login">
          {cta.signIn}
        </Link>
      </div>
    </section>
  );
}
