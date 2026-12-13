import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDynamicPageTranslation } from '../hooks/useDynamicPageTranslation';

const STORAGE_KEY = 'agriconnect_language';

export const languageNames = {
  en: 'English',
  hi: 'हिंदी',
  mr: 'मराठी',
};

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const { t, i18n } = useTranslation();
  const currentLang = ['en', 'hi', 'mr'].includes(i18n.language) ? i18n.language : 'en';
  const [isTranslating, setIsTranslating] = useState(false);
  const [translationError, setTranslationError] = useState(false);

  const handleStatusChange = useCallback(({ isTranslating: busy, hasError }) => {
    setIsTranslating(Boolean(busy));
    setTranslationError(Boolean(hasError));
  }, []);

  useDynamicPageTranslation(currentLang, { onStatusChange: handleStatusChange });

  useEffect(() => {
    document.documentElement.lang = currentLang;
  }, [currentLang]);

  const changeLanguage = (lang) => {
    if (!['en', 'hi', 'mr'].includes(lang)) return;
    i18n.changeLanguage(lang);
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // Ignore storage failures in restricted contexts.
    }
  };

  return (
    <LanguageContext.Provider
      value={{ currentLang, changeLanguage, t, isTranslating, translationError }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
