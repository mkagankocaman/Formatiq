import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';

export type ThemeMode = 'light' | 'dark' | 'auto';
export type ResolvedTheme = 'light' | 'dark';

interface ThemeContextType {
  themeMode: ThemeMode;
  resolvedTheme: ResolvedTheme;
  setThemeMode: (mode: ThemeMode) => void;
  toggleTheme: () => void;
}

const STORAGE_KEY = 'formatiq_theme_mode';

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

function getSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function getInitialThemeMode(): ThemeMode {
  if (typeof window === 'undefined') return 'auto';
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'auto') {
      return saved as ThemeMode;
    }
  } catch (e) {
    console.error('Error reading theme from localStorage:', e);
  }
  return 'auto';
}

function applyThemeToDOM(resolved: ResolvedTheme) {
  const root = document.documentElement;
  const body = document.body;
  const rootDiv = document.getElementById('root');

  if (resolved === 'dark') {
    root.classList.add('dark');
    root.setAttribute('data-theme', 'dark');
    root.style.colorScheme = 'dark';
    if (body) {
      body.classList.add('dark');
      body.setAttribute('data-theme', 'dark');
    }
    if (rootDiv) {
      rootDiv.classList.add('dark');
      rootDiv.setAttribute('data-theme', 'dark');
    }
  } else {
    root.classList.remove('dark');
    root.setAttribute('data-theme', 'light');
    root.style.colorScheme = 'light';
    if (body) {
      body.classList.remove('dark');
      body.setAttribute('data-theme', 'light');
    }
    if (rootDiv) {
      rootDiv.classList.remove('dark');
      rootDiv.setAttribute('data-theme', 'light');
    }
  }
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [themeMode, setThemeModeState] = useState<ThemeMode>(getInitialThemeMode);
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() => {
    const mode = getInitialThemeMode();
    return mode === 'auto' ? getSystemTheme() : mode;
  });

  const changeThemeWithTransition = useCallback((newMode: ThemeMode) => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const targetResolved = newMode === 'auto' ? (mediaQuery.matches ? 'dark' : 'light') : newMode;

    const performDOMUpdate = () => {
      applyThemeToDOM(targetResolved);
      setResolvedTheme(targetResolved);
      setThemeModeState(newMode);
    };

    // Use native View Transitions API if supported for ultra-fluid cinematic transition
    if (typeof document !== 'undefined' && 'startViewTransition' in document && typeof (document as unknown as { startViewTransition: unknown }).startViewTransition === 'function') {
      try {
        (document as unknown as { startViewTransition: (cb: () => void) => void }).startViewTransition(() => {
          performDOMUpdate();
        });
      } catch {
        performDOMUpdate();
      }
    } else {
      // High-performance CSS transition fallback
      const root = document.documentElement;
      root.classList.add('theme-transitioning');
      performDOMUpdate();
      setTimeout(() => {
        root.classList.remove('theme-transitioning');
      }, 450);
    }

    try {
      localStorage.setItem(STORAGE_KEY, newMode);
    } catch (e) {
      console.error('Error saving theme to localStorage:', e);
    }
  }, []);

  const setThemeMode = useCallback((mode: ThemeMode) => {
    changeThemeWithTransition(mode);
  }, [changeThemeWithTransition]);

  const toggleTheme = useCallback(() => {
    const nextMode = resolvedTheme === 'dark' ? 'light' : 'dark';
    changeThemeWithTransition(nextMode);
  }, [resolvedTheme, changeThemeWithTransition]);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

    const updateTheme = () => {
      const resolved = themeMode === 'auto' ? (mediaQuery.matches ? 'dark' : 'light') : themeMode;
      setResolvedTheme(resolved);
      applyThemeToDOM(resolved);
    };

    updateTheme();

    const handleMediaChange = () => {
      if (themeMode === 'auto') {
        const root = document.documentElement;
        root.classList.add('theme-transitioning');
        updateTheme();
        setTimeout(() => {
          root.classList.remove('theme-transitioning');
        }, 450);
      }
    };

    if (mediaQuery.addEventListener) {
      mediaQuery.addEventListener('change', handleMediaChange);
      return () => mediaQuery.removeEventListener('change', handleMediaChange);
    } else {
      mediaQuery.addListener(handleMediaChange);
      return () => mediaQuery.removeListener(handleMediaChange);
    }
  }, [themeMode]);

  return (
    <ThemeContext.Provider value={{ themeMode, resolvedTheme, setThemeMode, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = (): ThemeContextType => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
