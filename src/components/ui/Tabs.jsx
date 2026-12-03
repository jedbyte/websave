import React from 'react';

export default function Tabs({ tabs = [], value, onChange, className = '', ariaLabel }) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`flex flex-wrap items-center gap-2 border-b-2 border-[var(--nb-ink)] pb-2 ${className}`}
    >
      {tabs.map((tab) => {
        const active = tab.id === value;
        const Icon = tab.icon;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange?.(tab.id)}
            className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-sm font-semibold transition-colors focus:outline-none ${
              active
                ? 'border-[var(--nb-ink)] bg-brand-600 text-white dark:bg-brand-600'
                : 'border-transparent text-gray-500 hover:border-[var(--nb-ink)] hover:bg-white hover:text-gray-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
            }`}
          >
            {Icon && <Icon className="w-4 h-4 shrink-0" />}
            <span>{tab.label}</span>
            {typeof tab.count === 'number' && (
              <span
                className={`ml-0.5 rounded-full px-1.5 text-[10px] font-bold tabular-nums ${
                  active
                    ? 'bg-white/25 text-white'
                    : 'bg-gray-100 text-gray-500 dark:bg-slate-700 dark:text-slate-300'
                }`}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}