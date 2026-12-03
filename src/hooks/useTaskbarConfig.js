import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'websave_taskbar_hidden';

export const OPTIONAL_ITEMS = [
  { id: 'search', label: 'Search' },
  { id: 'newCollection', label: 'New collection' },
  { id: 'spaces', label: 'Spaces switcher' },
  { id: 'tour', label: 'Quick tour' },
  { id: 'theme', label: 'Theme toggle' }
];

function readHidden() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export default function useTaskbarConfig() {
  const [hidden, setHidden] = useState(readHidden);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(hidden));
    } catch {
      // ignore storage errors
    }
  }, [hidden]);

  const isHidden = useCallback((id) => hidden.includes(id), [hidden]);

  const toggle = useCallback((id) => {
    setHidden((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }, []);

  const showAll = useCallback(() => setHidden([]), []);

  return { hidden, isHidden, toggle, showAll, setHidden };
}