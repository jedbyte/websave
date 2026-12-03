import React, { createContext, useContext, useState, useCallback, useRef } from 'react';
import { CheckCircle, WarningCircle, Info, X } from '@phosphor-icons/react';

const ToastContext = createContext(null);

const TOAST_STYLES = {
  success: {
    icon: CheckCircle,
    box: 'border border-[var(--nb-ink)] bg-success-50 text-success-800 dark:bg-emerald-950/95 dark:text-emerald-200',
    iconColor: 'text-success-600 dark:text-emerald-400'
  },
  error: {
    icon: WarningCircle,
    box: 'border border-[var(--nb-ink)] bg-danger-50 text-danger-800 dark:bg-red-950/95 dark:text-red-200',
    iconColor: 'text-danger-600 dark:text-red-400'
  },
  info: {
    icon: Info,
    box: 'border border-[var(--nb-ink)] bg-brand-50 text-brand-800 dark:bg-slate-900/95 dark:text-brand-200',
    iconColor: 'text-brand-600 dark:text-brand-400'
  }
};

function ToastItem({ toast, onDismiss }) {
  const config = TOAST_STYLES[toast.type] || TOAST_STYLES.info;
  const Icon = config.icon;
  const action = toast.action;
  return (
    <div
      role="status"
      className={`pointer-events-auto px-4 py-2.5 rounded-lg shadow-nb-lg text-sm font-semibold flex items-center gap-2 max-w-sm animate-nb-pop ${config.box}`}
    >
      <Icon className={`w-4 h-4 shrink-0 ${config.iconColor}`} />
      <span className="flex-1 min-w-0">{toast.text}</span>
      {action && (
        <button
          onClick={() => {
            onDismiss();
            action.onClick?.();
          }}
          className="ml-1 px-2 py-0.5 rounded-md text-xs font-semibold bg-white/70 hover:bg-white border border-current/20 shrink-0"
        >
          {action.label || 'Undo'}
        </button>
      )}
      <button
        onClick={onDismiss}
        className="ml-1 opacity-60 hover:opacity-100 shrink-0"
        aria-label="Dismiss notification"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const idRef = useRef(0);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback(
    (type, text, opts = {}) => {
      const id = ++idRef.current;
      const duration = Number.isFinite(opts.duration) ? opts.duration : 3200;
      setToasts((prev) => [...prev, { id, type, text, action: opts.action }]);
      setTimeout(() => dismiss(id), duration);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="fixed bottom-5 right-5 z-[70] flex flex-col gap-2 items-end pointer-events-none">
        {toasts.map((t) => (
          <ToastItem key={t.id} toast={t} onDismiss={() => dismiss(t.id)} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  return ctx || (() => {});
}