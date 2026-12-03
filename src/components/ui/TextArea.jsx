import React from 'react';
import { fieldBase, FieldLabel } from './Input';

export default function TextArea({ label, error, hint, className = '', id, name, rows = 4, ...props }) {
  const inputId = id || name;
  return (
    <div className={className}>
      {label && <FieldLabel htmlFor={inputId}>{label}</FieldLabel>}
      <textarea
        id={inputId}
        name={name}
        rows={rows}
        className={`${fieldBase} ${
          error ? '!border-danger-500 focus:!shadow-[0_0_0_3px_rgba(220,38,38,0.35)]' : ''
        }`}
        {...props}
      />
      {error ? (
        <p className="mt-1 text-xs text-danger-600">{error}</p>
      ) : hint ? (
        <p className="mt-1 text-xs text-gray-500">{hint}</p>
      ) : null}
    </div>
  );
}