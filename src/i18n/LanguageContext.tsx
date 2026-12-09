import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  LANGUAGE_STORAGE_KEY,
  LanguageMode,
  ResolvedLanguage,
  detectBrowserLanguage,
  getInitialLanguageMode,
  resolveLanguage,
} from './languageDetection';
import { UI_TRANSLATIONS, UiTranslations } from './uiTranslations';

export interface LanguageContextValue {
  languageMode: LanguageMode;
  detectedLanguage: ResolvedLanguage;
  resolvedLanguage: ResolvedLanguage;
  setLanguageMode: (mode: LanguageMode) => void;
  t: UiTranslations;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [languageMode, setLanguageModeState] = useState<LanguageMode>(getInitialLanguageMode);
  const [detectedLanguage, setDetectedLanguage] = useState<ResolvedLanguage>(() =>
    detectBrowserLanguage()
  );

  const resolvedLanguage = resolveLanguage(languageMode, detectedLanguage);
  const t = UI_TRANSLATIONS[resolvedLanguage];

  const setLanguageMode = useCallback((mode: LanguageMode) => {
    setLanguageModeState(mode);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(LANGUAGE_STORAGE_KEY, mode);
      } catch {
        // Ignore storage write errors in restricted browsing contexts
      }
    }
  }, []);

  // Keep auto-detected locale in sync if the user changes browser language settings
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleLanguageChange = () => {
      setDetectedLanguage(detectBrowserLanguage());
    };

    window.addEventListener('languagechange', handleLanguageChange);
    return () => window.removeEventListener('languagechange', handleLanguageChange);
  }, []);

  // Sync document metadata with the active resolved language
  useEffect(() => {
    if (typeof document === 'undefined') return;

    document.documentElement.lang = resolvedLanguage;
    document.title = t.meta.title;

    const descriptionMeta = document.querySelector('meta[name="description"]');
    if (descriptionMeta) {
      descriptionMeta.setAttribute('content', t.meta.description);
    }
  }, [resolvedLanguage, t]);

  const value = useMemo<LanguageContextValue>(
    () => ({
      languageMode,
      detectedLanguage,
      resolvedLanguage,
      setLanguageMode,
      t,
    }),
    [languageMode, detectedLanguage, resolvedLanguage, setLanguageMode, t]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export const useLanguage = (): LanguageContextValue => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};
