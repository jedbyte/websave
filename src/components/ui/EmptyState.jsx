import React from 'react';

export default function EmptyState({ icon: Icon, title, hint, action, className = '' }) {
  return (
    <div
      className={`ws-empty-state text-center py-14 px-6 ${className}`}
    >
      {Icon && (
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-lg border border-[var(--nb-ink)] bg-white shadow-nb-xs dark:bg-slate-800">
          <Icon className="ws-empty-icon w-6 h-6" />
        </div>
      )}
      <p className="ws-empty-title text-sm font-bold">{title}</p>
      {hint && <p className="ws-empty-hint text-xs mt-1 max-w-md mx-auto">{hint}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}