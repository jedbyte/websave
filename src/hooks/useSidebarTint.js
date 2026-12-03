import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'websave_sidebar_tint';

function applyTint(value) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (value) {
    root.style.setProperty('--ws-sidebar-tint', value);
  } else {
    root.style.removeProperty('--ws-sidebar-tint');
  }
}

export default function useSidebarTint() {
  const [tint, setTintState] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });

  useEffect(() => {
    applyTint(tint);
  }, [tint]);

  const setTint = useCallback((value) => {
    const next = value || '';
    setTintState(next);
    try {
      if (next) localStorage.setItem(STORAGE_KEY, next);
      else localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
    applyTint(next);
  }, []);

  return { tint, setTint };
}