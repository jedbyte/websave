import React from 'react';

export default function Chip({ active = false, onClick, children, count, className = '' }) {
  const classes = `inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
    active
      ? 'border-[var(--nb-ink)] bg-brand-600 text-white dark:bg-brand-600'
      : 'border-[var(--nb-ink)] bg-white text-gray-700 hover:bg-gray-50 dark:bg-slate-800 dark:text-slate-200'
  } ${onClick ? 'cursor-pointer' : ''} ${className}`;

  if (onClick) {
    return (
      <button type="button" onClick={onClick} aria-pressed={active} className={classes}>
        {children}
        {typeof count === 'number' && <span className="text-[10px] opacity-80 tabular-nums">{count}</span>}
      </button>
    );
  }

  return (
    <span className={classes}>
      {children}
      {typeof count === 'number' && <span className="text-[10px] opacity-80 tabular-nums">{count}</span>}
    </span>
  );
}