import React from 'react';

const PRESETS = [
  { name: 'Default', value: '' },
  { name: 'Indigo', value: '#6366f1' },
  { name: 'Sky', value: '#0ea5e9' },
  { name: 'Emerald', value: '#10b981' },
  { name: 'Amber', value: '#f59e0b' },
  { name: 'Rose', value: '#f43f5e' },
  { name: 'Violet', value: '#8b5cf6' }
];

const DEFAULT_SWATCH = 'linear-gradient(135deg, #f5f4f0 50%, #cbd5e1 50%)';

export default function SidebarColorPicker({ tint, onChange }) {
  return (
    <div className="px-1 pb-1">
      <div className="flex items-center justify-between px-1.5 pb-1.5">
        <span className="text-[10px] font-semibold uppercase tracking-[.08em] text-[#78756e] dark:text-slate-400">
          Sidebar color
        </span>
        {tint ? (
          <button
            type="button"
            onClick={() => onChange('')}
            className="text-[10px] font-medium text-[#78756e] dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          >
            Reset
          </button>
        ) : null}
      </div>
      <div className="flex items-center gap-1.5 px-1">
        {PRESETS.map((preset) => {
          const active = (tint || '') === preset.value;
          return (
            <button
              key={preset.name}
              type="button"
              title={preset.name}
              aria-label={`${preset.name} sidebar color`}
              aria-pressed={active}
              onClick={() => onChange(preset.value)}
              className={`h-5 w-5 rounded-full border border-[var(--nb-ink)] transition-transform hover:scale-110 ${
                active
                  ? 'ring-2 ring-offset-1 ring-[var(--nb-ink)] ring-offset-white dark:ring-offset-slate-900'
                  : ''
              }`}
              style={{
                background: preset.value || DEFAULT_SWATCH
              }}
            />
          );
        })}

        <label
          className="relative h-5 w-5 cursor-pointer overflow-hidden rounded-full border border-[var(--nb-ink)]"
          title="Custom color"
        >
          <input
            type="color"
            value={tint || '#6366f1'}
            onChange={(e) => onChange(e.target.value)}
            className="absolute -inset-2 h-10 w-10 cursor-pointer opacity-0"
            aria-label="Custom sidebar color"
          />
          <span
            className="pointer-events-none absolute inset-0 rounded-full"
            style={{
              background:
                'conic-gradient(from 0deg, #f43f5e, #f59e0b, #10b981, #0ea5e9, #6366f1, #f43f5e)'
            }}
          />
        </label>
      </div>
    </div>
  );
}