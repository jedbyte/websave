import React from 'react';
import { Crown, ArrowSquareOut } from '@phosphor-icons/react';
import { hasProAccess } from '../lib/features';
import { useSubscription } from '../context/SubscriptionContext';
import Button from './ui/Button';

export function ProBadge({ className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400 text-[10px] font-semibold uppercase tracking-wide ${className}`}
    >
      <Crown className="w-2.5 h-2.5" />
      Pro
    </span>
  );
}

function goToBilling(onUpgrade) {
  if (onUpgrade) {
    onUpgrade();
    return;
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('websave:navigate', { detail: 'billing' }));
  }
}

export default function ProGate({
  children,
  subscription,
  fallback,
  featureName = 'this feature',
  onUpgrade,
  compact = false
}) {
  const ctx = useSubscription();
  const isPro = subscription !== undefined ? hasProAccess(subscription) : ctx.isPro;

  if (isPro) {
    return children;
  }

  if (fallback) {
    return fallback;
  }

  if (compact) {
    return (
      <button
        type="button"
        onClick={() => goToBilling(onUpgrade)}
        className="inline-flex items-center gap-1.5 rounded-md border border-dashed border-yellow-400/70 bg-yellow-50 dark:bg-yellow-900/20 px-2.5 py-1.5 text-xs font-semibold text-yellow-700 dark:text-yellow-400 hover:bg-yellow-100 dark:hover:bg-yellow-900/30"
      >
        <Crown className="w-3.5 h-3.5" />
        {featureName}
        <ProBadge />
      </button>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center p-8 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-dashed border-slate-300 dark:border-slate-600">
      <div className="w-12 h-12 rounded-full bg-yellow-100 dark:bg-yellow-900/30 flex items-center justify-center mb-4">
        <Crown className="w-6 h-6 text-yellow-600 dark:text-yellow-400" />
      </div>
      <h3 className="text-lg font-semibold text-slate-950 dark:text-white mb-2">
        Unlock {featureName}
      </h3>
      <p className="text-sm text-slate-600 dark:text-slate-400 text-center mb-4 max-w-md">
        This feature is available with WebSave Pro. Upgrade to unlock advanced capabilities.
      </p>
      <Button variant="primary" onClick={() => goToBilling(onUpgrade)}>
        <Crown className="w-4 h-4" />
        Upgrade to Pro
        <ArrowSquareOut className="w-3.5 h-3.5" />
      </Button>
    </div>
  );
}