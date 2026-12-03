import React from 'react';

export default function PageHeader({ title, subtitle, actions, icon: Icon, className = '' }) {
  return (
    <div className={`ws-page-header flex flex-wrap items-center justify-between gap-4 ${className}`}>
      <div className="min-w-0">
        <div className="flex items-center gap-2.5">
          {Icon && <Icon className="h-6 w-6 shrink-0 text-slate-500 dark:text-slate-400" />}
          <h2 className="ws-page-title text-xl font-bold">{title}</h2>
        </div>
        {subtitle && <p className="ws-page-subtitle text-sm mt-1">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}