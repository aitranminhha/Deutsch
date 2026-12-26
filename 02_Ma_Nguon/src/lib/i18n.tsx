import React, { createContext, useContext, useState } from 'react';

export type Lang = 'vi' | 'de';

interface LanguageContextValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: (viText: string, deText: string) => string;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'vi',
  setLang: () => {},
  t: (viText) => viText,
});

const STORAGE_KEY = 'deutsch_lms_lang';

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      return saved === 'de' ? 'de' : 'vi';
    } catch {
      return 'vi';
    }
  });

  const setLang = (next: Lang) => {
    setLangState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
      document.documentElement.lang = next;
    } catch {
      // ignore
    }
  };

  const t = (viText: string, deText: string) => (lang === 'de' ? deText : viText);

  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
