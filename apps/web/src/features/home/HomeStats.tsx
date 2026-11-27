import { useI18n } from '../../i18n/I18nProvider';
import { homeMessages } from './homeMessages';

export function HomeStats() {
  const { lang } = useI18n();
  const { stats } = homeMessages[lang];
  return (
    <section className="home-band home-stats" aria-label={stats.title}>
      <dl className="home-stats__list">
        {stats.items.map((item) => (
          <div className="home-stats__item" key={item.label}>
            <dt className="label">{item.label}</dt>
            <dd>{item.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
