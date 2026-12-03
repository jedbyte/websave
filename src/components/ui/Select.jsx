import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, CaretDown } from '@phosphor-icons/react';

export const fieldBase =
  'ws-input w-full px-3 py-2 text-sm focus:outline-none disabled:bg-transparent disabled:text-gray-500 dark:disabled:text-gray-400';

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

function readOptions(children) {
  return React.Children.toArray(children)
    .filter((c) => c && c.type === 'option')
    .map((c) => ({
      value: c.props.value,
      label: c.props.children,
      disabled: Boolean(c.props.disabled)
    }));
}

export function SelectControl({
  value,
  onChange,
  disabled = false,
  placeholder = 'Select…',
  className = '',
  name,
  children
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const listId = useId();

  const options = useMemo(() => readOptions(children), [children]);
  const selectedIndex = options.findIndex((o) => o.value === value);
  const selected = selectedIndex >= 0 ? options[selectedIndex] : null;

  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  useEffect(() => {
    if (open) setActive(selectedIndex >= 0 ? selectedIndex : 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const choose = (opt) => {
    if (!opt || opt.disabled) return;
    onChange?.({ target: { value: opt.value, name } });
    setOpen(false);
    triggerRef.current?.focus();
  };

  const move = (dir) => {
    if (options.length === 0) return;
    setActive((i) => {
      let n = i;
      for (let k = 0; k < options.length; k += 1) {
        n = (n + dir + options.length) % options.length;
        if (!options[n].disabled) break;
      }
      return n;
    });
  };

  const onKeyDown = (e) => {
    if (disabled) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        setActive(selectedIndex >= 0 ? selectedIndex : 0);
      } else {
        move(e.key === 'ArrowDown' ? 1 : -1);
      }
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (open) choose(options[active]);
      else setOpen(true);
    } else if (e.key === 'Escape') {
      setOpen(false);
    } else if (e.key === 'Home') {
      e.preventDefault();
      setActive(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      setActive(options.length - 1);
    } else if (e.key === 'Tab') {
      setOpen(false);
    }
  };

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={selected ? undefined : placeholder}
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={onKeyDown}
        className={`${fieldBase} flex items-center justify-between gap-2 text-left ${
          disabled ? 'cursor-not-allowed' : 'cursor-pointer'
        }`}
      >
        <span className={`truncate ${selected ? '' : 'text-gray-400 dark:text-slate-500'}`}>
          {selected ? selected.label : placeholder}
        </span>
        <CaretDown
          className={`w-4 h-4 shrink-0 text-gray-400 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-50 mt-1 max-h-60 w-full overflow-auto rounded-md border border-[var(--nb-ink)] bg-white p-1 shadow-nb-md dark:bg-slate-900"
        >
          {options.length === 0 && (
            <li className="px-2.5 py-1.5 text-xs text-gray-400">No options</li>
          )}
          {options.map((opt, i) => {
            const isSelected = i === selectedIndex;
            const isActive = i === active;
            return (
              <li
                key={String(opt.value)}
                role="option"
                aria-selected={isSelected}
                aria-disabled={opt.disabled || undefined}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  choose(opt);
                }}
                className={`flex cursor-pointer items-center justify-between gap-2 rounded px-2.5 py-1.5 text-sm ${
                  opt.disabled
                    ? 'cursor-not-allowed text-gray-300 dark:text-slate-600'
                    : isSelected
                    ? 'bg-brand-50 font-semibold text-brand-700 dark:bg-brand-950/60 dark:text-brand-300'
                    : isActive
                    ? 'bg-gray-100 text-gray-900 dark:bg-slate-800 dark:text-white'
                    : 'text-gray-700 dark:text-slate-200'
                }`}
              >
                <span className="truncate">{opt.label}</span>
                {isSelected && <Check className="w-4 h-4 shrink-0" />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default function Select({
  label,
  error,
  hint,
  className = '',
  id,
  name,
  children,
  ...props
}) {
  const inputId = id || name;
  return (
    <div className={className}>
      {label && <FieldLabel htmlFor={inputId}>{label}</FieldLabel>}
      <SelectControl name={name} aria-invalid={error ? 'true' : undefined} {...props}>
        {children}
      </SelectControl>
      {error ? (
        <p className="mt-1 text-xs font-medium text-danger-600">{error}</p>
      ) : hint ? (
        <p className="mt-1 text-xs text-gray-500 dark:text-slate-400">{hint}</p>
      ) : null}
    </div>
  );
}