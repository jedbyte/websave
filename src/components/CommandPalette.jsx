import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MagnifyingGlass, ArrowBendDownRight } from '@phosphor-icons/react';

export default function CommandPalette({ open, onClose, actions = [] }) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActive(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter((a) => a.label.toLowerCase().includes(q));
  }, [actions, query]);

  useEffect(() => {
    setActive(0);
  }, [query]);

  if (!open) return null;

  const runAt = (index) => {
    const action = filtered[index];
    if (action) {
      onClose();
      action.run?.();
    }
  };

  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, filtered.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      runAt(active);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] bg-slate-900/50 backdrop-blur-xs flex items-start justify-center p-4 pt-[12vh]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className="nb-panel bg-white dark:bg-slate-900 w-full max-w-lg overflow-hidden animate-nb-pop"
        onKeyDown={onKeyDown}
      >
        <div className="flex items-center gap-2.5 px-4 py-3">
          <MagnifyingGlass className="w-4 h-4 text-gray-400 shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type a command..."
            className="flex-1 text-sm bg-transparent text-slate-900 dark:text-white focus:outline-none placeholder:text-gray-400"
          />
          <kbd className="text-[10px] px-1.5 py-0.5 rounded border border-[var(--nb-ink)] bg-gray-100 dark:bg-slate-800 text-gray-500 dark:text-slate-400 font-mono">
            Esc
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto py-1.5">
          {filtered.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-gray-500 dark:text-slate-400">
              No matching commands
            </p>
          ) : (
            filtered.map((action, index) => {
              const Icon = action.icon;
              return (
                <button
                  key={action.id || action.label}
                  type="button"
                  onMouseEnter={() => setActive(index)}
                  onClick={() => runAt(index)}
                  className={`w-full flex items-center gap-3 px-4 py-2 text-sm text-left border-l-4 ${
                    index === active
                      ? 'border-[var(--nb-ink)] bg-brand-50 dark:bg-brand-950/60 text-brand-700 dark:text-brand-300 font-semibold'
                      : 'border-transparent text-gray-700 dark:text-slate-200 hover:bg-gray-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {Icon && <Icon className="w-4 h-4 shrink-0" />}
                  <span className="flex-1 min-w-0 truncate">{action.label}</span>
                  {action.section && (
                    <span className="text-[11px] text-gray-400 shrink-0 font-mono">{action.section}</span>
                  )}
                  {index === active && <ArrowBendDownRight className="w-3.5 h-3.5 text-gray-400 shrink-0" />}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}