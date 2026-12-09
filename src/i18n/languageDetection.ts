export type LanguageMode = 'auto' | 'tr' | 'en';
export type ResolvedLanguage = 'tr' | 'en';

export const LANGUAGE_STORAGE_KEY = 'formatiq_language_mode';

/**
 * Detects the preferred application language from the browser navigator.
 * Returns 'tr' for Turkish locales (tr, tr-TR, tr_CY, etc.) and 'en' for all others.
 * Safe in Node.js and SSR environments.
 */
export function detectBrowserLanguage(
  nav?: Pick<Navigator, 'language' | 'languages'> | null
): ResolvedLanguage {
  const target = nav === undefined ? (typeof navigator !== 'undefined' ? navigator : null) : nav;
  const primary = target?.language || target?.languages?.[0] || '';
  return /^tr(?:-|_|$)/i.test(primary.trim()) ? 'tr' : 'en';
}

/**
 * Resolves an explicit or auto language mode to a concrete locale ('tr' | 'en').
 */
export function resolveLanguage(
  mode: LanguageMode,
  detected: ResolvedLanguage = detectBrowserLanguage()
): ResolvedLanguage {
  return mode === 'auto' ? detected : mode;
}

/**
 * Reads the persisted language mode from localStorage, falling back to 'auto'.
 */
export function getInitialLanguageMode(): LanguageMode {
  if (typeof window === 'undefined') return 'auto';
  try {
    const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (saved === 'auto' || saved === 'tr' || saved === 'en') {
      return saved;
    }
  } catch {
    // Ignore storage access errors (e.g., restricted private browsing)
  }
  return 'auto';
}

/**
 * Formats the auto-fixed output DOCX filename according to the active locale.
 */
export function formatLocalizedFixedFileName(
  originalName: string,
  locale: ResolvedLanguage
): string {
  const cleaned = (originalName || '')
    .trim()
    .replace(/\.docx$/i, '')
    .replace(/_(duzeltilmis|fixed)$/i, '');
  const base = cleaned || (locale === 'tr' ? 'belge' : 'document');
  return locale === 'tr' ? `${base}_duzeltilmis.docx` : `${base}_fixed.docx`;
}

/**
 * Concise bilingual selector helper for localized labels and interpolated messages.
 */
export function pickLang<T>(lang: ResolvedLanguage, tr: T, en: T): T {
  return lang === 'tr' ? tr : en;
}
