import React from 'react';

const base =
  'inline-flex items-center justify-center rounded-md border border-transparent transition-colors duration-150 focus:outline-none disabled:opacity-40 disabled:cursor-not-allowed hover:border-[var(--nb-ink)]';

const variants = {
  ghost:
    'text-gray-400 hover:text-gray-700 hover:bg-white dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800',
  danger:
    'text-gray-400 hover:text-danger-600 hover:bg-danger-50 dark:text-slate-400 dark:hover:text-red-400 dark:hover:bg-red-950/50',
  brand:
    'text-brand-600 hover:bg-brand-50 dark:text-brand-400 dark:hover:bg-brand-950/50',
  success:
    'text-success-600 hover:bg-success-50 dark:text-emerald-400 dark:hover:bg-emerald-950/50'
};

const sizes = {
  sm: 'p-1',
  md: 'p-1.5'
};

export default function IconButton({
  label,
  variant = 'ghost',
  size = 'md',
  className = '',
  children,
  ...props
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      className={`${base} ${variants[variant] || variants.ghost} ${sizes[size] || sizes.md} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}