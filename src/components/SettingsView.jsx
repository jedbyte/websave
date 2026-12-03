import React, { useState } from 'react';
import { Warning, Camera, Lock, SignOut, List, Moon, Palette, ShieldCheck, Sun, CreditCard, ClockCounterClockwise } from '@phosphor-icons/react';
import { useEnv } from '../context/EnvContext';
import { useTheme } from '../context/ThemeContext';
import { useSubscription } from '../context/SubscriptionContext';
import PageHeader from './ui/PageHeader';
import Card from './ui/Card';
import Button from './ui/Button';
import Input from './ui/Input';
import SidebarColorPicker from './SidebarColorPicker';
import ProGate, { ProBadge } from './ProGate';
import { SelectControl } from './ui/Select';
import ConfirmDialog from './ui/ConfirmDialog';
import { createAutosaveSnapshot } from '../db/sessionDb';
import { OPTIONAL_ITEMS } from '../hooks/useTaskbarConfig';
import {
  readScheduledBackupConfig,
  writeScheduledBackupConfig
} from '../hooks/useScheduledBackups';

export default function SettingsView({
  onReload,
  pinEnabled = (() => {
    try {
      return Boolean(JSON.parse(localStorage.getItem('osm_pin_config') || '{}').enabled);
    } catch {
      return false;
    }
  })(),
  onUpdatePin = (enabled, code) =>
    localStorage.setItem('osm_pin_config', JSON.stringify({ enabled, code })),
  onLogout,
  onShowToast,
  onClearAll,
  tint,
  setTint,
  isHidden,
  onToggleHidden,
  showAll,
  onNavigate
}) {
  const { env } = useEnv();
  const { theme, setTheme } = useTheme();
  const { isPro } = useSubscription();
  const [scheduled, setScheduled] = useState(readScheduledBackupConfig);
  const [newPin, setNewPin] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const [autoSaving, setAutoSaving] = useState(false);
  const [autoPrefs, setAutoPrefs] = useState(() => {
    try {
      return JSON.parse(
        localStorage.getItem('websave_autosave_preferences') ||
          '{"trigger":"interval","tabChangePercent":25,"notify":false}'
      );
    } catch {
      return { trigger: 'interval', tabChangePercent: 25, notify: false };
    }
  });

  const notify = (type, text) => {
    if (onShowToast) onShowToast(type, text);
  };

  const [savingPin, setSavingPin] = useState(false);

  const handleSetPin = async (e) => {
    e.preventDefault();
    const trimmed = newPin.trim();
    if (trimmed.length < 4) {
      notify('error', 'PIN or password must be at least 4 characters.');
      return;
    }
    setSavingPin(true);
    try {
      await onUpdatePin(true, trimmed);
      setNewPin('');
      notify('success', 'Account lock PIN/password enabled.');
    } catch (error) {
      notify('error', error?.message || 'Could not securely save the PIN.');
    } finally {
      setSavingPin(false);
    }
  };

  const handleClearAll = async () => {
    setConfirmClear(false);
    if (onClearAll) {
      await onClearAll();
    }
    onReload?.();
    notify('success', 'All local data cleared.');
  };

  const handleManualAutoSave = async () => {
    setAutoSaving(true);
    try {
      const snap = await createAutosaveSnapshot(
        `Recovery snapshot — ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
      );
      if (!snap) throw new Error('No saved sessions to snapshot.');
      notify('success', 'Recovery snapshot updated.');
      onReload?.();
    } catch (err) {
      notify('error', `Snapshot failed: ${err.message}`);
    } finally {
      setAutoSaving(false);
    }
  };

  const updateAutoPrefs = (patch) => {
    const next = { ...autoPrefs, ...patch };
    setAutoPrefs(next);
    localStorage.setItem('websave_autosave_preferences', JSON.stringify(next));
  };

  const updateScheduled = (patch) => {
    const next = writeScheduledBackupConfig(patch);
    setScheduled(next);
  };

  return (
    <div className="ws-page space-y-6 max-w-4xl">
      <PageHeader
        title="Settings"
        subtitle="Manage your appearance, recovery preferences, privacy, and account lock."
      />

      {/* Appearance */}
      <Card className="p-5 space-y-3">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            {theme === 'dark' ? (
              <Moon className="w-5 h-5 text-brand-400" />
            ) : (
              <Sun className="w-5 h-5 text-slate-500 dark:text-slate-400" />
            )}
            <div>
              <h3 className="text-base font-semibold text-gray-900 dark:text-white">Appearance</h3>
              <p className="text-xs text-gray-500">
                Choose light or dark mode across the workspace and landing page.
              </p>
            </div>
          </div>
          <div className="inline-flex rounded-md border border-[var(--nb-ink)] p-1 bg-[var(--ws-surface-muted)] gap-1">
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`inline-flex items-center gap-1.5 rounded border px-3 py-1.5 text-xs font-semibold transition-colors ${
                theme === 'light'
                  ? 'border-[var(--nb-ink)] bg-white text-slate-950 dark:bg-slate-900 dark:text-white'
                  : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              Light
            </button>
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`inline-flex items-center gap-1.5 rounded border px-3 py-1.5 text-xs font-semibold transition-colors ${
                theme === 'dark'
                  ? 'border-[var(--nb-ink)] bg-slate-900 text-white'
                  : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              Dark
            </button>
          </div>
        </div>
        <div className="flex items-center justify-between gap-4 flex-wrap pt-3 mt-1">
          <div className="flex items-center gap-2.5">
            <Palette className="w-4 h-4 text-gray-500 dark:text-slate-400" />
            <div>
              <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Taskbar color</h3>
              <p className="text-xs text-gray-500 dark:text-slate-400">Tint applied to the taskbar surface.</p>
            </div>
          </div>
          <ProGate featureName="Custom sidebar color" onUpgrade={() => onNavigate?.('billing')} fallback={<div className="flex items-center gap-2"><div className="opacity-40 pointer-events-none"><SidebarColorPicker tint="" onChange={() => {}} /></div><ProBadge /></div>}>
            <SidebarColorPicker tint={tint} onChange={setTint} />
          </ProGate>
        </div>
      </Card>

      {/* Taskbar */}
      <Card className="p-5 space-y-3">
        <div className="flex items-center gap-2">
          <List className="w-5 h-5 text-slate-500 dark:text-slate-400" />
          <h3 className="text-base font-semibold text-gray-900 dark:text-white">Taskbar</h3>
        </div>
        <p className="text-sm text-gray-600">
          Choose which optional actions appear on the taskbar. Log out, New Space, and navigation
          are always available.
        </p>
        <ul className="space-y-1.5">
          {OPTIONAL_ITEMS.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-3">
              <span className="text-sm text-gray-700 dark:text-slate-200">{item.label}</span>
              <input
                type="checkbox"
                checked={!isHidden(item.id)}
                onChange={() => onToggleHidden(item.id)}
                className="h-4 w-4 rounded border-gray-300 text-brand-600"
              />
            </li>
          ))}
        </ul>
        <div className="pt-1">
          <Button size="sm" variant="secondary" onClick={showAll}>
            Show all
          </Button>
        </div>
      </Card>

      {/* Local-first */}
      <Card className="p-5 space-y-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-slate-500 dark:text-slate-400" />
              <h3 className="text-base font-semibold text-gray-900 dark:text-white">Local-first, no account</h3>
        </div>
        <p className="text-sm text-gray-600">
          Everything — collections, cookies, and passwords — stays on this device. Set a PIN or
          password below to lock your account when you log out, or use an encrypted backup file to
          move your workspace elsewhere.
        </p>
      </Card>

      {/* Autosave & Recovery */}
      {env.ENABLE_AUTO_SAVE && (
        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Camera className="w-5 h-5 text-slate-500 dark:text-slate-400" />
              <h3 className="text-base font-semibold text-gray-900 dark:text-white">Automatic recovery snapshots</h3>
            </div>
            <span className="text-xs px-2.5 py-1 rounded-full border font-medium bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700">
              Every {env.AUTO_SAVE_INTERVAL_MINUTES} min
            </span>
          </div>
          <p className="text-sm text-gray-600">
            Snapshots are kept in Recovery and never overwrite your saved sessions. Nothing is saved
            when nothing changed.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="text-xs text-gray-600">
              Trigger
              <SelectControl
                className="mt-1 w-full"
                value={autoPrefs.trigger}
                onChange={(e) => updateAutoPrefs({ trigger: e.target.value })}
              >
                <option value="interval">Time interval</option>
                <option value="tabs">Tab changes</option>
                <option value="both">Both</option>
              </SelectControl>
            </label>
            <label className="text-xs text-gray-600">
              Interval (minutes)
              <input
                type="number"
                min="1"
                disabled
                title="Configured on the self-hosted server"
                className="mt-1 w-full rounded-md border border-dashed border-[var(--nb-ink)] bg-gray-50 dark:bg-slate-800 px-2.5 py-2 text-gray-500 dark:text-slate-400"
                value={env.AUTO_SAVE_INTERVAL_MINUTES}
              />
            </label>
            <label className="text-xs text-gray-600">
              Tab-change threshold (%)
              <input
                type="number"
                min="1"
                max="100"
                className="mt-1 w-full rounded-md border border-[var(--nb-ink)] bg-white dark:bg-slate-900 px-2.5 py-2 focus:outline-none focus:shadow-[0_0_0_3px_var(--nb-focus-color)]"
                value={autoPrefs.tabChangePercent}
                onChange={(e) =>
                  updateAutoPrefs({
                    tabChangePercent: Math.min(100, Math.max(1, Number(e.target.value) || 1))
                  })
                }
              />
            </label>
          </div>
          <label className="flex items-center gap-2 text-xs text-gray-600 cursor-pointer">
            <input
              type="checkbox"
              checked={autoPrefs.notify}
              onChange={(e) => updateAutoPrefs({ notify: e.target.checked })}
              className="rounded border-gray-300 text-brand-600"
            />
            Show automatic save notifications
          </label>
          <div>
            <Button variant="secondary" loading={autoSaving} onClick={handleManualAutoSave}>
              <Camera className="w-4 h-4" />
              {autoSaving ? 'Saving snapshot…' : 'Save recovery snapshot now'}
            </Button>
          </div>
        </Card>
      )}

      {/* Scheduled backups (Pro) */}
      <ProGate
        featureName="Scheduled backups"
        onUpgrade={() => onNavigate?.('billing')}
        fallback={
          <Card className="p-5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ClockCounterClockwise className="w-5 h-5 text-slate-500 dark:text-slate-400" />
                <h3 className="text-base font-semibold text-gray-900 dark:text-white">Scheduled backups</h3>
              </div>
              <ProBadge />
            </div>
            <p className="text-sm text-gray-600">
              Automatically create a local backup on a schedule while WebSave is open. Available with
              WebSave Pro.
            </p>
            <Button variant="secondary" size="sm" onClick={() => onNavigate?.('billing')}>
              Upgrade to Pro
            </Button>
          </Card>
        }
      >
        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ClockCounterClockwise className="w-5 h-5 text-slate-500 dark:text-slate-400" />
              <h3 className="text-base font-semibold text-gray-900 dark:text-white">Scheduled backups</h3>
            </div>
            <ProBadge />
          </div>
          <p className="text-sm text-gray-600">
            Automatically create a named local backup on a schedule while WebSave is open. Missed
            backups run the next time you open the app.
          </p>
          <label className="flex items-center gap-2 text-xs text-gray-600 cursor-pointer">
            <input
              type="checkbox"
              checked={scheduled.enabled}
              onChange={(e) => updateScheduled({ enabled: e.target.checked })}
              className="rounded border-gray-300 text-brand-600"
            />
            Enable scheduled backups
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="text-xs text-gray-600">
              Interval (hours)
              <input
                type="number"
                min="1"
                disabled={!scheduled.enabled}
                className="mt-1 w-full rounded-md border border-[var(--nb-ink)] bg-white dark:bg-slate-900 px-2.5 py-2 disabled:opacity-50"
                value={scheduled.intervalHours}
                onChange={(e) =>
                  updateScheduled({ intervalHours: Math.min(720, Math.max(1, Number(e.target.value) || 1)) })
                }
              />
            </label>
            <label className="text-xs text-gray-600">
              Max versions
              <input
                type="number"
                min="1"
                disabled={!scheduled.enabled}
                className="mt-1 w-full rounded-md border border-[var(--nb-ink)] bg-white dark:bg-slate-900 px-2.5 py-2 disabled:opacity-50"
                value={scheduled.maxVersions}
                onChange={(e) =>
                  updateScheduled({ maxVersions: Math.min(100, Math.max(1, Number(e.target.value) || 1)) })
                }
              />
            </label>
          </div>
        </Card>
      </ProGate>

      {/* PIN / Password Lock */}
      {env.ENABLE_PIN_LOCK && (
        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Lock className="w-5 h-5 text-gray-700" />
              <h3 className="text-base font-semibold text-gray-900 dark:text-white">Account lock (PIN / Password)</h3>
            </div>
            <span
              className={`text-xs px-2.5 py-1 rounded-full border font-medium ${
                pinEnabled
                  ? 'bg-success-50 text-success-700 border-success-200'
                  : 'bg-gray-100 text-gray-600 border-gray-200'
              }`}
            >
              {pinEnabled ? 'Locked on sign-out' : 'Unlocked'}
            </span>
          </div>

          <p className="text-sm text-gray-600">
            Set a PIN or password (at least 4 characters) to lock your account. Signing out returns
            to the landing page, and your PIN will be required to sign back in.
          </p>

          <form onSubmit={handleSetPin} className="flex flex-wrap items-center gap-3">
            <Input
              type="password"
              maxLength={32}
              value={newPin}
              onChange={(e) => setNewPin(e.target.value)}
              placeholder="PIN or password (4+ chars)"
              className="w-56"
            />
            <Button type="submit" disabled={savingPin}>{savingPin ? 'Saving…' : pinEnabled ? 'Update PIN' : 'Set PIN & Lock'}</Button>
            {pinEnabled && onLogout && (
              <Button type="button" variant="secondary" onClick={onLogout}>
                <SignOut className="w-4 h-4" />
                Lock &amp; Log out
              </Button>
            )}
          </form>
        </Card>
      )}

      {/* Data & Privacy */}
      <Card className="p-5 space-y-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-slate-500 dark:text-slate-400" />
          <h3 className="text-base font-semibold text-gray-900 dark:text-white">Data &amp; Privacy</h3>
        </div>
        <ul className="space-y-2 text-sm text-gray-600">
          <li className="flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-slate-500 dark:text-slate-400 mt-0.5 shrink-0" />
            <span>
              <strong className="font-medium text-gray-900 dark:text-white">Local-first storage.</strong> Sessions,
              cookies, and passwords are stored in this browser on this device.
            </span>
          </li>
          <li className="flex items-start gap-2">
            <Lock className="w-4 h-4 text-slate-500 dark:text-slate-400 mt-0.5 shrink-0" />
            <span>
              <strong className="font-medium text-gray-900 dark:text-white">Encrypted backups.</strong> Portable
              backup files are password-protected before they leave the device.
            </span>
          </li>
          <li className="flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-slate-500 dark:text-slate-400 mt-0.5 shrink-0" />
            <span>
              <strong className="font-medium text-gray-900 dark:text-white">No analytics.</strong> WebSave does not
              track usage or send your data anywhere.
            </span>
          </li>
        </ul>
      </Card>

      {/* Billing & Subscription */}
      <Card className="p-5 space-y-3">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-slate-500 dark:text-slate-400" />
            <h3 className="text-base font-semibold text-gray-900 dark:text-white">Billing &amp; Subscription</h3>
          </div>
          <Button variant="secondary" size="sm" onClick={() => onNavigate?.('billing')}>
            <CreditCard className="w-3.5 h-3.5" />
            Manage
          </Button>
        </div>
        <p className="text-sm text-gray-600">
          Upgrade to WebSave Pro for unlimited Spaces, advanced recovery, and priority sync.
        </p>
      </Card>

      {/* Danger Zone */}
      <section className="bg-danger-50 dark:bg-danger-950/30 border border-[var(--nb-ink)] rounded-xl p-5 space-y-3 shadow-nb-md">
        <div className="flex items-center gap-2 text-danger-700">
          <Warning className="w-5 h-5" />
          <h3 className="text-base font-semibold">Clear workspace</h3>
        </div>
        <p className="text-sm text-danger-700">
          Permanently delete all saved sessions, recovery snapshots, and local backups on this
          device.
        </p>
        <Button variant="danger" onClick={() => setConfirmClear(true)}>
          Clear all local data
        </Button>
      </section>

      <ConfirmDialog
        isOpen={confirmClear}
        title="Clear all local data?"
        message="All sessions, recovery snapshots, and local backups will be permanently deleted. This cannot be undone."
        confirmLabel="Clear all data"
        onConfirm={handleClearAll}
        onCancel={() => setConfirmClear(false)}
      />
    </div>
  );
}
