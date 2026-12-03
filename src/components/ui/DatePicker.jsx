import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CaretLeft, CaretRight, CalendarBlank } from '@phosphor-icons/react';
import { FieldLabel, fieldBase } from './Select';

const pad = (n) => String(n).padStart(2, '0');
const toKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromKey = (s) => {
  if (!s) return null;
  const [y, m, d] = String(s).split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
};
const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

export default function DatePicker({
  label,
  error,
  hint,
  className = '',
  id,
  name,
  value,
  onChange,
  disabled = false,
  placeholder = 'Pick a date'
}) {
  const inputId = id || name;
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);

  const selected = useMemo(() => fromKey(value), [value]);
  const [view, setView] = useState(() => {
    const d = fromKey(value) || new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const d = fromKey(value) || new Date();
    setView(new Date(d.getFullYear(), d.getMonth(), 1));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const cells = useMemo(() => {
    const year = view.getFullYear();
    const month = view.getMonth();
    const startDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const arr = [];
    for (let i = 0; i < 42; i += 1) {
      const dayNum = i - startDay + 1;
      if (dayNum < 1 || dayNum > daysInMonth) {
        arr.push(null);
      } else {
        arr.push(new Date(year, month, dayNum));
      }
    }
    return arr;
  }, [view]);

  const choose = (d) => {
    onChange?.({ target: { value: toKey(d), name } });
    setOpen(false);
    triggerRef.current?.focus();
  };

  const onKeyDown = (e) => {
    if (e.key === 'Escape') setOpen(false);
    if (e.key === 'Tab') setOpen(false);
  };

  const todayKey = toKey(new Date());

  return (
    <div className={className}>
      {label && <FieldLabel htmlFor={inputId}>{label}</FieldLabel>}
      <div ref={rootRef} className="relative">
        <button
          ref={triggerRef}
          id={inputId}
          type="button"
          role="combobox"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-label={selected ? undefined : placeholder}
          disabled={disabled}
          onClick={() => setOpen((v) => !v)}
          onKeyDown={onKeyDown}
          className={`${fieldBase} flex items-center justify-between gap-2 text-left ${
            disabled ? 'cursor-not-allowed' : 'cursor-pointer'
          }`}
        >
          <span className={`truncate ${selected ? '' : 'text-gray-400 dark:text-slate-500'}`}>
            {selected
              ? selected.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
              : placeholder}
          </span>
          <CalendarBlank className="w-4 h-4 shrink-0 text-gray-400" />
        </button>

        {open && (
          <div
            role="dialog"
            aria-label="Choose date"
            className="absolute z-50 mt-1 w-72 rounded-md border border-[var(--nb-ink)] bg-white p-3 shadow-nb-md dark:bg-slate-900"
          >
            <div className="mb-2 flex items-center justify-between">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => setView(new Date(view.getFullYear(), view.getMonth() - 1, 1))}
                className="inline-flex h-7 w-7 items-center justify-center rounded border border-transparent hover:border-[var(--nb-ink)] hover:bg-gray-100 dark:hover:bg-slate-800"
              >
                <CaretLeft className="w-4 h-4" />
              </button>
              <div className="text-sm font-semibold text-gray-900 dark:text-white">
                {MONTHS[view.getMonth()]} {view.getFullYear()}
              </div>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => setView(new Date(view.getFullYear(), view.getMonth() + 1, 1))}
                className="inline-flex h-7 w-7 items-center justify-center rounded border border-transparent hover:border-[var(--nb-ink)] hover:bg-gray-100 dark:hover:bg-slate-800"
              >
                <CaretRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-0.5 text-center text-[10px] font-semibold text-gray-400">
              {WEEKDAYS.map((w) => (
                <div key={w} className="py-1">{w}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-0.5">
              {cells.map((d, i) => {
                if (!d) return <div key={`e-${i}`} />;
                const key = toKey(d);
                const isSelected = value === key;
                const isToday = key === todayKey;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => choose(d)}
                    className={`h-8 rounded text-xs font-medium transition-colors ${
                      isSelected
                        ? 'border border-[var(--nb-ink)] bg-brand-600 text-white'
                        : isToday
                        ? 'border border-[var(--nb-ink)] bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300'
                        : 'text-gray-700 hover:bg-gray-100 dark:text-slate-200 dark:hover:bg-slate-800'
                    }`}
                  >
                    {d.getDate()}
                  </button>
                );
              })}
            </div>

            <div className="mt-2 flex items-center justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={() => choose(new Date())}
                className="rounded border border-[var(--nb-ink)] px-2.5 py-1 text-xs font-semibold hover:bg-gray-100 dark:hover:bg-slate-800"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => {
                  onChange?.({ target: { value: '', name } });
                  setOpen(false);
                }}
                className="rounded px-2.5 py-1 text-xs font-medium text-gray-500 hover:text-gray-900 dark:text-slate-400 dark:hover:text-white"
              >
                Clear
              </button>
            </div>
          </div>
        )}
      </div>
      {error ? (
        <p className="mt-1 text-xs font-medium text-danger-600">{error}</p>
      ) : hint ? (
        <p className="mt-1 text-xs text-gray-500 dark:text-slate-400">{hint}</p>
      ) : null}
    </div>
  );
}