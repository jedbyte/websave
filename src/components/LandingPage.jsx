import React, { useEffect, useState } from 'react';
import {
  Check,
  Clock,
  ArrowSquareOut,
  Stack,
  Lock,
  List,
  MagnifyingGlass,
  ShieldCheck,
  X
} from '@phosphor-icons/react';
import BrandLogo from './BrandLogo';
import Button from './ui/Button';

const HERO_FADE = { animation: 'nb-fade 0.4s cubic-bezier(0.22, 1, 0.36, 1) both' };

export default function LandingPage({ onGetStarted, onSignIn, isLocked = false }) {
  const [menuOpen, setListOpen] = useState(false);
  const [infoModal, setInfoModal] = useState(null);

  const scrollToSection = (id) => {
    setListOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (!infoModal) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setInfoModal(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [infoModal]);

  return (
    <div className="min-h-screen bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <a href="#top" className="inline-flex items-center" aria-label="WebSave home">
            <BrandLogo className="h-7 sm:h-8 w-auto" />
          </a>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-600 dark:text-slate-300">
            <button
              type="button"
              onClick={() => scrollToSection('features')}
              className="hover:text-slate-950 dark:hover:text-slate-100 transition-colors"
            >
              Features
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('privacy')}
              className="hover:text-slate-950 dark:hover:text-slate-100 transition-colors"
            >
              Privacy
            </button>
          </nav>

          <div className="hidden md:flex items-center gap-2.5">
            {isLocked ? (
              <Button onClick={onSignIn}>
                <Lock className="w-3.5 h-3.5" />
                Sign in
              </Button>
            ) : (
              <Button onClick={onGetStarted}>Get started</Button>
            )}
          </div>

          <div className="md:hidden flex items-center gap-2">
            <button
              type="button"
              onClick={() => setListOpen((v) => !v)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--nb-ink)] bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200"
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
            >
              {menuOpen ? <X className="w-5 h-5" /> : <List className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div className="md:hidden bg-white dark:bg-slate-950 px-4 pb-4 space-y-2">
            <button
              type="button"
              onClick={() => scrollToSection('features')}
              className="block w-full min-h-[44px] text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-900"
            >
              Features
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('privacy')}
              className="block w-full min-h-[44px] text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-900"
            >
              Privacy
            </button>
            <div className="pt-2 flex flex-col gap-2">
              {isLocked ? (
                <Button onClick={onSignIn} className="w-full min-h-[44px]">
                  <Lock className="w-3.5 h-3.5" />
                  Sign in
                </Button>
              ) : (
                <Button onClick={onGetStarted} className="w-full min-h-[44px]">
                  Get started
                </Button>
              )}
            </div>
          </div>
        )}
      </header>

      <main id="top">
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-brand-50/60 via-transparent to-transparent dark:from-brand-950/30"
          />
          <div className="relative z-10 mx-auto max-w-6xl px-4 pt-16 pb-20 sm:px-6 lg:pt-28 lg:pb-32">
            <div
              className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center"
              style={HERO_FADE}
            >
              <div className="lg:col-span-6 space-y-6">
                <h1 className="font-display font-black text-4xl sm:text-5xl lg:text-6xl tracking-tight text-slate-950 dark:text-slate-100 leading-[1.05]">
                  Keep every useful tab within reach.
                </h1>

                <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                  Save groups of websites into Spaces, protect your workspace with a PIN lock, and
                  pick up right where you left off.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  {isLocked ? (
                    <Button size="lg" onClick={onSignIn} className="min-h-[44px]">
                      <Lock className="w-4 h-4" />
                      Sign in with PIN
                    </Button>
                  ) : (
                    <Button size="lg" onClick={onGetStarted} className="min-h-[44px]">
                      Get started free
                    </Button>
                  )}
                  <Button
                    size="lg"
                    variant="secondary"
                    onClick={() => scrollToSection('features')}
                    className="min-h-[44px]"
                  >
                    Explore features
                  </Button>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                  <span>
                    {isLocked
                      ? 'Account lock is enabled on this device. Enter your PIN to sign in.'
                      : 'No tracking. Your workspace stays private on your device.'}
                  </span>
                  {isLocked && (
                    <button
                      type="button"
                      onClick={onGetStarted}
                      className="font-medium text-brand-600 dark:text-brand-400 hover:underline"
                    >
                      Lost your PIN? Get started fresh →
                    </button>
                  )}
                </div>
              </div>

              {/* Product preview */}
              <div className="lg:col-span-6">
                <div className="relative">
                  <div
                    aria-hidden="true"
                    className="hidden lg:block absolute inset-0 translate-x-3 translate-y-3 rounded-[var(--nb-radius-xl)] bg-brand-600"
                  />
                  <div className="nb-panel relative bg-white dark:bg-slate-900 p-4 sm:p-5">
                    <div className="rounded-lg border border-[var(--nb-ink)] bg-white dark:bg-slate-950 overflow-hidden">
                      <div className="flex items-center justify-between px-4 py-3.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <BrandLogo className="h-5 w-auto shrink-0" />
                          <span className="text-slate-300 dark:text-slate-700">/</span>
                          <div className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 truncate">
                            <span className="h-2 w-2 rounded-full bg-brand-600 shrink-0" />
                            Profile: Work Research
                          </div>
                        </div>
                        <span className="rounded border border-[var(--nb-ink)] bg-brand-600 px-2.5 py-1 text-[11px] font-bold text-white shrink-0">
                          New session
                        </span>
                      </div>

                      <div className="px-4 pb-4 space-y-3">
                        <div className="rounded-lg bg-slate-50/80 dark:bg-slate-900/80 p-3.5 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                              Q3 Product Architecture
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                              8 websites · Updated today
                            </p>
                          </div>
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-300 shrink-0">
                            Open links
                            <ArrowSquareOut className="w-3 h-3" />
                          </span>
                        </div>

                        <div className="rounded-lg bg-slate-50/80 dark:bg-slate-900/80 p-3.5 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                              Design System References
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                              5 websites · Updated yesterday
                            </p>
                          </div>
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-300 shrink-0">
                            Open links
                            <ArrowSquareOut className="w-3 h-3" />
                          </span>
                        </div>

                        <div className="rounded-xl border border-brand-200 dark:border-brand-800/70 bg-brand-50/60 dark:bg-brand-950/40 p-3.5 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Clock className="h-[18px] w-[18px] shrink-0 text-slate-500 dark:text-slate-400" />
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                                Recovery snapshot · 14:20
                              </p>
                              <p className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
                                Kept separate from saved sessions
                              </p>
                            </div>
                          </div>
                          <span className="text-xs font-medium text-brand-700 dark:text-brand-400 shrink-0">
                            Restore
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Merged features */}
        <section
          id="features"
          className="bg-gradient-to-b from-white via-slate-50/70 to-white dark:from-slate-950 dark:via-slate-900/50 dark:to-slate-950 py-20 sm:py-28"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-12">
            <div className="max-w-2xl space-y-4">
              <h2 className="font-display font-black text-2xl sm:text-3xl tracking-tight text-slate-950 dark:text-slate-100">
                Everything you need to keep tabs.
              </h2>
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                One calm workspace for the links you keep coming back to — saved, organized, and
                locked when you step away.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
              <div className="nb-card p-6 space-y-4">
                <div className="nb-inset p-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Stack className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                      Quarterly Planning
                    </span>
                  </div>
                  <span className="rounded border border-[var(--nb-ink)] bg-white dark:bg-slate-900 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300 shrink-0">
                    12 links
                  </span>
                </div>
                <div>
                  <h3 className="text-base font-semibold text-slate-950 dark:text-slate-100">
                    Collections
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    Group the tabs you need into named collections and reopen them in one click.
                  </p>
                </div>
              </div>

              <div className="nb-card p-6 space-y-4">
                <div className="nb-inset p-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <MagnifyingGlass className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                    <span className="text-xs text-slate-700 dark:text-slate-300 truncate">
                      Q3 Product Architecture
                    </span>
                  </div>
                  <span className="text-[11px] font-medium text-brand-600 dark:text-brand-400 shrink-0">
                    Open
                  </span>
                </div>
                <div>
                  <h3 className="text-base font-semibold text-slate-950 dark:text-slate-100">
                    Command launcher
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    Filter commands, Spaces, and collections by name and jump straight to them with
                    Ctrl/⌘+K.
                  </p>
                </div>
              </div>

              <div className="nb-card p-6 space-y-4">
                <div className="nb-inset p-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Lock className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                      Workspace locked
                    </span>
                  </div>
                  <span className="text-[11px] font-semibold text-brand-600 dark:text-brand-400 shrink-0">
                    Resume
                  </span>
                </div>
                <div>
                  <h3 className="text-base font-semibold text-slate-950 dark:text-slate-100">
                    Lock &amp; resume
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    Lock your workspace with a PIN and move it between devices with encrypted
                    backups.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Privacy strip */}
        <section id="privacy" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
          <div className="nb-card bg-slate-50 dark:bg-slate-900 p-6 sm:p-10">
            <div className="flex items-center gap-2.5 mb-5">
              <ShieldCheck className="w-5 h-5 text-slate-500 dark:text-slate-400 dark:text-brand-400" />
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-950 dark:text-slate-100">
                Built for private browsing habits
              </h2>
            </div>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm text-slate-700 dark:text-slate-300">
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-slate-500 dark:text-slate-400 mt-0.5 shrink-0" />
                <span>No analytics, telemetry, or tracking pixels</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-slate-500 dark:text-slate-400 mt-0.5 shrink-0" />
                <span>Local-first storage stays privately on your device</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-slate-500 dark:text-slate-400 mt-0.5 shrink-0" />
                <span>Optional PIN / password lock protects access when signed out</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-slate-500 dark:text-slate-400 mt-0.5 shrink-0" />
                <span>Cookie and proxy data are never automatically applied to a browser</span>
              </li>
            </ul>
          </div>
        </section>

        {/* Final CTA */}
        <div
          aria-hidden="true"
          className="h-16 sm:h-20 bg-gradient-to-b from-white to-brand-600 dark:from-slate-950 dark:to-brand-600"
        />
        <section className="bg-brand-600 py-20 sm:py-24">
          <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 space-y-6">
            <h2 className="font-display font-black text-3xl sm:text-4xl tracking-tight text-white">
              Stop rebuilding the same tabs.
            </h2>
            <div className="flex justify-center">
              {isLocked ? (
                <Button size="lg" variant="secondary" onClick={onSignIn} className="min-h-[44px]">
                  <Lock className="w-4 h-4" />
                  Sign in with PIN
                </Button>
              ) : (
                <Button size="lg" variant="secondary" onClick={onGetStarted} className="min-h-[44px]">
                  Start saving sessions
                </Button>
              )}
            </div>
          </div>
        </section>
        <div
          aria-hidden="true"
          className="h-16 sm:h-20 bg-gradient-to-b from-brand-600 to-white dark:from-brand-600 dark:to-slate-950"
        />
      </main>

      {/* Footer */}
      <footer className="bg-white dark:bg-slate-950">
        <div className="mx-auto flex max-w-6xl flex-col sm:flex-row items-center justify-between gap-4 px-4 py-8 sm:px-6 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-3">
            <BrandLogo className="h-5 w-auto" />
            <span>© {new Date().getFullYear()}</span>
          </div>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => setInfoModal('privacy')}
              className="hover:text-slate-900 dark:hover:text-slate-100"
            >
              Privacy
            </button>
            <button
              type="button"
              onClick={() => setInfoModal('terms')}
              className="hover:text-slate-900 dark:hover:text-slate-100"
            >
              Terms
            </button>
            <button
              type="button"
              onClick={() => setInfoModal('help')}
              className="hover:text-slate-900 dark:hover:text-slate-100"
            >
              Help
            </button>
            {isLocked && (
              <button
                type="button"
                onClick={onSignIn}
                className="hover:text-slate-900 dark:hover:text-slate-100 font-medium text-slate-700 dark:text-slate-200"
              >
                Sign in
              </button>
            )}
          </div>
        </div>
      </footer>

      {infoModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setInfoModal(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md nb-card p-6 space-y-3 animate-nb-pop"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-950 dark:text-slate-100 capitalize">
                {infoModal}
              </h3>
              <button
                type="button"
                onClick={() => setInfoModal(null)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {infoModal === 'privacy' && (
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                WebSave does not include analytics, telemetry, or tracking pixels. Your sessions and
                profile settings stay on your device. Transfer them with a password-protected backup
                file, or enable a PIN lock in Settings.
              </p>
            )}
            {infoModal === 'terms' && (
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                WebSave is a browser-based session workspace. You retain ownership of all saved
                sessions, URLs, and profile settings. Keep a backup before restoring or replacing a
                workspace.
              </p>
            )}
            {infoModal === 'help' && (
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Click Get started to create your first Space and optionally set a PIN or password.
                When you log out, you return here. If you set a PIN, sign back in with it; otherwise
                choose Get started to re-enter your workspace.
              </p>
            )}
            <div className="pt-2 flex justify-end">
              <Button size="sm" variant="secondary" onClick={() => setInfoModal(null)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}