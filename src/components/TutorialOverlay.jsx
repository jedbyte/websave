import React, { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Cookie,
  FolderSimple,
  Heart,
  ClockCounterClockwise,
  Stack,
  SquaresFour,
  Gear,
  ShareNetwork,
  X
} from '@phosphor-icons/react';

export const TUTORIAL_STORAGE_KEY = 'websave_tutorial_dismissed';

const STEPS = [
  {
    id: 'dashboard',
    view: 'dashboard',
    target: '[data-tour="taskbar-search"]',
    icon: SquaresFour,
    title: 'Welcome to WebSave',
    description:
      'Your Dashboard summarizes every Space, collection, and saved link on this device. Use Search (/) anytime to jump to any Space or collection.'
  },
  {
    id: 'spaces',
    view: 'dashboard',
    target: '[data-tour="taskbar-spaces"]',
    icon: FolderSimple,
    title: 'Organize with Spaces',
    description:
      'Group your work into color-coded Spaces on the taskbar. Click any Space to switch context and view its collections right away.'
  },
  {
    id: 'collections',
    view: 'sessions',
    target: '[data-tour="nav-sessions"]',
    icon: Stack,
    title: 'Collections & Tab Views',
    description:
      'Create collections from anywhere (Ctrl+Shift+P), paste multiple URLs at once, drag tabs to reorder, and switch between Board, List, and Compact views.'
  },
  {
    id: 'favorites',
    view: 'favorites',
    target: '[data-tour="nav-favorites"]',
    icon: Heart,
    title: 'Pin Your Favorites',
    description:
      'Click the heart icon on any tab inside a collection to pin it here for one-click access across your active Space.'
  },
  {
    id: 'recovery',
    view: 'recovery',
    target: '[data-tour="nav-recovery"]',
    icon: ClockCounterClockwise,
    title: '24-Hour Recovery',
    description:
      'Automatic snapshots from the last 24 hours live here so you can review and restore links without overwriting saved collections.'
  },
  {
    id: 'backups',
    view: 'backups',
    target: '[data-tour="nav-backups"]',
    icon: ShareNetwork,
    title: 'Backups & Sharing',
    description:
      'Export encrypted local backups, restore from a file, or generate shareable links for your collections.'
  },
  {
    id: 'settings',
    view: 'settings',
    target: '[data-tour="nav-settings"]',
    icon: Gear,
    title: 'Settings & Preferences',
    description:
      'Configure autosave triggers, favicon fetching, and data controls. You can replay this tour anytime from Gear.'
  },
  {
    id: 'security',
    view: 'cookies',
    target: ['[data-tour="nav-passwords"]', '[data-tour="nav-cookies"]'],
    icon: Cookie,
    title: 'Passwords, Cookies & Groups',
    description:
      'Save passwords per Space and manage cookie sets, cookie groups, and proxy rules—all isolated cleanly to each Space.'
  }
];

function computeCardPosition(rect, viewportW, viewportH) {
  // Stationary card: fixed at bottom-center, above the always-expanded taskbar
  const cardW = Math.min(380, viewportW - 32);
  const cardH = 260;
  const top = Math.max(16, viewportH - cardH - 96);
  const left = Math.max(16, Math.round((viewportW - cardW) / 2));
  return { top, left, width: cardW };
}

export default function TutorialOverlay({ open, onClose, onNavigate }) {
  const [stepIndex, setStepIndex] = useState(0);
  const [dontShowAgain, setDontShowAgain] = useState(
    () => localStorage.getItem(TUTORIAL_STORAGE_KEY) === 'true'
  );
  const [rect, setRect] = useState(null);
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 800
  }));

  const step = STEPS[stepIndex] || STEPS[0];

  const measureTarget = useCallback(() => {
    setViewport({ w: window.innerWidth, h: window.innerHeight });
    if (!step?.target) {
      setRect(null);
      return false;
    }
    const targets = Array.isArray(step.target) ? step.target : [step.target];
    let union = null;
    for (const sel of targets) {
      const el = document.querySelector(sel);
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) continue;
      if (!union) {
        union = {
          top: r.top,
          left: r.left,
          right: r.right,
          bottom: r.bottom,
          width: r.width,
          height: r.height
        };
      } else {
        union.top = Math.min(union.top, r.top);
        union.left = Math.min(union.left, r.left);
        union.right = Math.max(union.right, r.right);
        union.bottom = Math.max(union.bottom, r.bottom);
        union.width = union.right - union.left;
        union.height = union.bottom - union.top;
      }
    }
    if (!union) {
      setRect(null);
      return false;
    }
    setRect(union);
    return true;
  }, [step]);

  useEffect(() => {
    if (!open) return;
    setStepIndex(0);
    setDontShowAgain(localStorage.getItem(TUTORIAL_STORAGE_KEY) === 'true');
  }, [open]);

  useEffect(() => {
    if (!open || !step) return;
    onNavigate?.(step.view);
    const timer = setTimeout(measureTarget, 60);
    return () => clearTimeout(timer);
  }, [open, step, onNavigate, measureTarget]);

  useLayoutEffect(() => {
    if (!open) return;
    window.addEventListener('resize', measureTarget);
    window.addEventListener('scroll', measureTarget, true);
    const sel = step?.target ? (Array.isArray(step.target) ? step.target[0] : step.target) : null;
    const el = sel ? document.querySelector(sel) : null;
    let ro;
    if (el && typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => measureTarget());
      ro.observe(el);
    }
    const iv = setInterval(() => measureTarget(), 300);
    return () => {
      window.removeEventListener('resize', measureTarget);
      window.removeEventListener('scroll', measureTarget, true);
      ro?.disconnect();
      clearInterval(iv);
    };
  }, [open, measureTarget, step]);

  const handleClose = useCallback(() => {
    if (dontShowAgain) {
      localStorage.setItem(TUTORIAL_STORAGE_KEY, 'true');
    } else {
      localStorage.removeItem(TUTORIAL_STORAGE_KEY);
    }
    onClose?.();
  }, [dontShowAgain, onClose]);

  const handlePrev = useCallback(() => {
    setStepIndex((i) => Math.max(0, i - 1));
  }, []);

  const handleNext = useCallback(() => {
    if (stepIndex >= STEPS.length - 1) {
      handleClose();
    } else {
      setStepIndex((i) => Math.min(STEPS.length - 1, i + 1));
    }
  }, [stepIndex, handleClose]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleClose();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, handleClose, handleNext, handlePrev]);

  if (!open) return null;

  const Icon = step.icon;
  const pos = computeCardPosition(rect, viewport.w, viewport.h);
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === STEPS.length - 1;

  return (
    <div
      className="fixed inset-0 z-[90]"
      role="dialog"
      aria-modal="true"
      aria-label="WebSave quick tour"
    >
      {/* Dark backdrop (with spotlight cutout when target is visible) */}
      {rect ? (
        <>
          <div
            className="fixed inset-0 bg-transparent"
            onClick={handleClose}
            aria-hidden="true"
          />
          <div
            aria-hidden="true"
            className="fixed pointer-events-none rounded-xl ring-2 ring-brand-400 transition-all duration-200"
            style={{
              top: Math.max(4, rect.top - 4),
              left: Math.max(4, rect.left - 4),
              width: rect.width + 8,
              height: rect.height + 8,
              boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.58)'
            }}
          />
        </>
      ) : (
        <div
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-[1px]"
          onClick={handleClose}
          aria-hidden="true"
        />
      )}

      {/* Floating Tutorial Card */}
      <div
        className="fixed z-[91] nb-panel bg-white dark:bg-slate-900 p-5 transition-all duration-200 animate-nb-pop"
        style={{ top: pos.top, left: pos.left, width: pos.width }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Icon className="h-[18px] w-[18px] shrink-0 text-slate-500 dark:text-slate-400" />
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#78756e] dark:text-slate-400">
              Step {stepIndex + 1} of {STEPS.length}
            </span>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 dark:hover:bg-slate-800 hover:text-gray-700 dark:hover:text-slate-200"
            aria-label="Close tutorial"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <h3 className="mt-3 text-base font-semibold text-gray-900 dark:text-white">{step.title}</h3>
        <p className="mt-1.5 text-sm leading-relaxed text-[#4b4944] dark:text-slate-300">{step.description}</p>

        {/* Step dots */}
        <div className="mt-4 flex items-center gap-1.5" aria-hidden="true">
          {STEPS.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setStepIndex(idx)}
              className={`h-1.5 rounded-full transition-all ${
                idx === stepIndex
                  ? 'w-5 bg-brand-600'
                  : 'w-1.5 bg-[#dcd9d0] hover:bg-[#b8b4a8]'
              }`}
              tabIndex={-1}
            />
          ))}
        </div>

        <div className="mt-4 pt-3.5 flex items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs text-[#5c5953] dark:text-slate-400 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={dontShowAgain}
              onChange={(e) => {
                const checked = e.target.checked;
                setDontShowAgain(checked);
                if (checked) {
                  localStorage.setItem(TUTORIAL_STORAGE_KEY, 'true');
                } else {
                  localStorage.removeItem(TUTORIAL_STORAGE_KEY);
                }
              }}
              className="rounded border-gray-300 text-brand-600 focus:ring-brand-500"
            />
            Don't show again
          </label>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handlePrev}
              disabled={isFirst}
              aria-label="Previous step"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#e2e0d8] dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-700 dark:text-slate-300 hover:bg-[#f5f4f0] dark:hover:bg-slate-700 disabled:opacity-40 disabled:pointer-events-none transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label={isLast ? 'Finish tutorial' : 'Next step'}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--nb-ink)] bg-brand-600 px-3 text-xs font-bold text-white hover:bg-brand-700 transition-colors"
            >
              {isLast ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  Done
                </>
              ) : (
                <>
                  Next
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
