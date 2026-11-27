import { useI18n } from '../../i18n/I18nProvider';
import { homeMessages } from './homeMessages';

export function HomeSteps() {
  const { lang, t } = useI18n();
  const { steps } = homeMessages[lang];
  return (
    <section className="home-band home-steps" id="steps">
      <div className="home-heading">
        <div>
          <p className="label kicker">{t.steps.title}</p>
          <h2 className="home-heading__title">
            {steps.title.before}
            <em>{steps.title.accent}</em>
            {steps.title.after}
          </h2>
        </div>
        <p className="home-heading__aside">{steps.aside}</p>
      </div>

      <ol className="home-steps__list">
        {t.steps.items.map((step, index) => (
          <li className="home-step" key={step.name}>
            <span className="home-step__num" aria-hidden="true">
              {index + 1}
            </span>
            <p className="label home-step__label">{steps.labels[index]}</p>
            <h3 className="home-step__name">{step.name}</h3>
            <p className="home-step__text">{step.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
