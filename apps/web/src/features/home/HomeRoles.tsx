import { Link } from 'react-router-dom';
import { useI18n } from '../../i18n/I18nProvider';
import { homeMessages } from './homeMessages';

const TAG_TONES = ['muted', 'accent', 'ink', 'ink', 'muted'];

export function HomeRoles() {
  const { lang } = useI18n();
  const { roles } = homeMessages[lang];
  return (
    <section className="home-roles" id="roles">
      <div className="home-heading">
        <div>
          <p className="label kicker">{roles.kicker}</p>
          <h2 className="home-heading__title">
            {roles.title.before}
            <em>{roles.title.accent}</em>
            {roles.title.after}
          </h2>
        </div>
        <p className="home-heading__aside">{roles.aside}</p>
      </div>

      <ul className="home-roles__list">
        {roles.items.map((role, index) => (
          <li className="home-role" key={role.name}>
            <span className={`label home-role__tag home-role__tag--${TAG_TONES[index]}`}>{role.tag}</span>
            <div>
              <h3 className="home-role__name">{role.name}</h3>
              <p className="home-role__text">{role.text}</p>
            </div>
            <div className="home-role__scope">
              <p className="home-role__scope-value">{role.scope}</p>
              <p className="label home-role__scope-note">{role.scopeNote}</p>
              {role.name === 'Guest' && (
                <Link className="label home-role__link" to="/gyms">
                  {roles.browse} <span aria-hidden="true">→</span>
                </Link>
              )}
              {role.name === 'Customer' && (
                <Link className="label home-role__link" to="/register">
                  {roles.register} <span aria-hidden="true">→</span>
                </Link>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
