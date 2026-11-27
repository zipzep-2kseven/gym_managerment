import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { messages, type Lang, type Messages } from './messages';

const STORAGE_KEY = 'multi-gym.lang';

const I18nContext = createContext<{ lang: Lang; setLang: (lang: Lang) => void; t: Messages } | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => (localStorage.getItem(STORAGE_KEY) === 'en' ? 'en' : 'vi'));

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = (next: Lang) => {
    localStorage.setItem(STORAGE_KEY, next);
    setLangState(next);
  };

  return <I18nContext.Provider value={{ lang, setLang, t: messages[lang] }}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const context = useContext(I18nContext);
  if (!context) throw new Error('useI18n must be used inside I18nProvider');
  return context;
}
