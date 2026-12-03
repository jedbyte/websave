import React from 'react';

export const fieldBase =
  'ws-input w-full px-3 py-2 text-sm focus:outline-none disabled:bg-transparent disabled:text-gray-500 dark:disabled:text-slate-400';

export function FieldLabel({ htmlFor, children }) {
  return (
    <label
      htmlFor={htmlFor}
      className="ws-field-label block text-xs font-medium text-gray-700 dark:text-slate-300 mb-1"
    >
      {children}
    </label>
  );
}

export default function Input({ label, error, hint, className = '', id, name, ...props }) {
  const inputId = id || name;
  return (
    <div className={className}>
      {label && <FieldLabel htmlFor={inputId}>{label}</FieldLabel>}
      <input
        id={inputId}
        name={name}
        aria-invalid={error ? 'true' : undefined}
        className={`${fieldBase} ${
          error ? '!border-danger-500 focus:!shadow-[0_0_0_3px_rgba(220,38,38,0.35)]' : ''
        }`}
        {...props}
      />
      {error ? (
        <p className="mt-1 text-xs font-medium text-danger-600">{error}</p>
      ) : hint ? (
        <p className="mt-1 text-xs text-gray-500 dark:text-slate-400">{hint}</p>
      ) : null}
    </div>
  );
}