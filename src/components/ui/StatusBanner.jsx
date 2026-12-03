import React from 'react';
import { CheckCircle, WarningCircle, Info } from '@phosphor-icons/react';

const styles = {
  success:
    'bg-emerald-50 border-emerald-300 text-emerald-800 dark:bg-emerald-950/50 dark:border-emerald-700 dark:text-emerald-200',
  error:
    'bg-red-50 border-red-300 text-red-800 dark:bg-red-950/50 dark:border-red-700 dark:text-red-200',
  info:
    'bg-brand-50 border-brand-300 text-brand-800 dark:bg-brand-950/50 dark:border-brand-700 dark:text-brand-200'
};

const iconStyles = {
  success: 'text-emerald-600 dark:text-emerald-400',
  error: 'text-red-600 dark:text-red-400',
  info: 'text-brand-600 dark:text-brand-400'
};

const icons = { success: CheckCircle, error: WarningCircle, info: Info };

export default function StatusBanner({ type = 'info', children, action, className = '' }) {
  const Icon = icons[type] || Info;
  const style = styles[type] || styles.info;
  const iconStyle = iconStyles[type] || iconStyles.info;
  return (
    <div
      role={type === 'error' ? 'alert' : 'status'}
      className={`flex items-center gap-2.5 p-3 rounded-md border text-sm font-medium ${style} ${className}`}
    >
      <Icon className={`w-4 h-4 shrink-0 ${iconStyle}`} />
      <span className="flex-1 min-w-0">{children}</span>
      {action}
    </div>
  );
}