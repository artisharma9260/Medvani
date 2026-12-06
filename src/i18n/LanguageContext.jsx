// src/i18n/LanguageContext.jsx
import React, { createContext, useContext, useState, useEffect } from 'react';
import { t, LANGUAGES } from './translations';

const LanguageContext = createContext(null);

const STORAGE_KEY = 'medvani_language';

export function LanguageProvider({ children }) {
  const [langCode, setLangCode] = useState(null); // null = not yet chosen
  const [showSelector, setShowSelector] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && LANGUAGES.find((l) => l.code === saved)) {
      setLangCode(saved);
      setShowSelector(false);
    } else {
      setShowSelector(true);
    }
  }, []);

  const selectLanguage = (code) => {
    localStorage.setItem(STORAGE_KEY, code);
    setLangCode(code);
    setShowSelector(false);
  };

  const resetLanguage = () => {
    localStorage.removeItem(STORAGE_KEY);
    setShowSelector(true);
  };

  const currentLang = LANGUAGES.find((l) => l.code === langCode) || LANGUAGES[0];

  const translate = (key) => t(key, langCode || 'en');

  return (
    <LanguageContext.Provider
      value={{ langCode: langCode || 'en', currentLang, translate, selectLanguage, resetLanguage, showSelector }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLang() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLang must be used inside LanguageProvider');
  return ctx;
}
