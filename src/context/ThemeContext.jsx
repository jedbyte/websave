import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Moon, Sun } from '@phosphor-icons/react';

const THEME_STORAGE_KEY = 'websave_theme';

function getInitialTheme() {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // ignore storage errors
  }
  return 'light';
}

const ThemeContext = createContext({
  theme: 'light',
  isDark: false,
  setTheme: () => {},
  toggleTheme: () => {}
});

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(getInitialTheme);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
      root.style.colorScheme = 'dark';
    } else {
      root.classList.remove('dark');
      root.style.colorScheme = 'light';
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const setTheme = useCallback((next) => {
    setThemeState(next === 'dark' ? 'dark' : 'light');
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  return (
    <ThemeContext.Provider
      value={{ theme, isDark: theme === 'dark', setTheme, toggleTheme }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}

export function ThemeToggle({ className = '', showLabel = false }) {
  const { isDark, toggleTheme } = useTheme();
  const label = isDark ? 'Switch to light mode' : 'Switch to dark mode';
  return (
    <div className={`inline-flex items-center gap-2 ${className}`}>
      <button
        type="button"
        role="switch"
        aria-checked={isDark}
        aria-label={label}
        title={label}
        onClick={toggleTheme}
        className="group relative inline-flex h-9 w-[74px] shrink-0 items-center rounded-full border border-[var(--nb-ink)] bg-[var(--ws-surface-muted)] p-1 transition-colors duration-200"
      >
        <Sun
          className={`pointer-events-none absolute left-[7px] h-4 w-4 text-amber-500 transition-opacity duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isDark ? 'opacity-50' : 'opacity-0'
          }`}
        />
        <Moon
          className={`pointer-events-none absolute right-[7px] h-4 w-4 text-slate-400 transition-opacity duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isDark ? 'opacity-0' : 'opacity-50'
          }`}
        />
        <span
          className={`relative z-10 flex h-7 w-7 items-center justify-center rounded-full border border-[var(--nb-ink)] bg-white text-amber-500 shadow-nb-xs transition-[transform,background-color,color] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform dark:bg-slate-900 dark:text-amber-300 ${
            isDark ? 'translate-x-[38px]' : 'translate-x-0'
          }`}
        >
          {isDark ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
        </span>
      </button>
      {showLabel && (
        <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
          {isDark ? 'Light mode' : 'Dark mode'}
        </span>
      )}
    </div>
  );
}
