import { useI18n } from '../i18n/I18nProvider';
import type { Lang } from '../i18n/messages';

const LANGS: Lang[] = ['vi', 'en'];

export function LangToggle() {
  const { lang, setLang, t } = useI18n();
  return (
    <div className="site-lang" role="group" aria-label={t.langLabel}>
      {LANGS.map((code) => (
        <button key={code} type="button" aria-pressed={lang === code} onClick={() => setLang(code)}>
          {code.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
