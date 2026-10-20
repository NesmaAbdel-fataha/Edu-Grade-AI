import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { resolveInitialTheme } from './theme';

const ThemeContext = createContext(null);
const THEME_STORAGE_KEY = 'edugrade-theme';

function readSavedTheme() {
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function ThemeProvider({ children }) {
  const [hasExplicitTheme, setHasExplicitTheme] = useState(() => {
    const saved = readSavedTheme();
    return saved === 'light' || saved === 'dark';
  });
  const [theme, setThemeState] = useState(() => {
    const systemPrefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches || false;
    return resolveInitialTheme(readSavedTheme(), systemPrefersDark);
  });

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
  }, [theme]);

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!media) return undefined;

    const updateFromSystem = (event) => {
      if (!hasExplicitTheme) setThemeState(event.matches ? 'dark' : 'light');
    };
    media.addEventListener?.('change', updateFromSystem);
    return () => media.removeEventListener?.('change', updateFromSystem);
  }, [hasExplicitTheme]);

  const setTheme = useCallback((nextTheme) => {
    if (nextTheme !== 'light' && nextTheme !== 'dark') return;
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    } catch {
      // Keep the in-memory choice usable when browser storage is unavailable.
    }
    setHasExplicitTheme(true);
    setThemeState(nextTheme);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  }, [setTheme, theme]);

  const value = useMemo(() => ({ theme, setTheme, toggleTheme }), [setTheme, theme, toggleTheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used within ThemeProvider');
  return context;
}
