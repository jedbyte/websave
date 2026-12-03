import React, { useMemo, useState } from 'react';
import { Lock, ShareNetwork, X } from '@phosphor-icons/react';
import { encryptBackup } from '../lib/encryptedBackup';
import { loadStore } from '../lib/profileStore';
import { loadPasswords } from '../lib/passwordStore';
import Card from './ui/Card';
import Button from './ui/Button';
import Input from './ui/Input';
import StatusBanner from './ui/StatusBanner';

function download(filename, content) {
  const blob = new Blob([content], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function PasswordModal({ open, busy, onClose, onSubmit }) {
  const [password, setPassword] = useState('');
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[70] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Encrypt shared collections"
        className="nb-panel bg-white w-full max-w-sm p-6 animate-nb-pop"
      >
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-base font-semibold text-gray-900">Password-protect this share</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600" aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </div>
        <p className="text-xs text-gray-500 mb-3">
          Choose a password. The recipient needs the same password to decrypt and import the
          collections.
        </p>
        <Input
          label="Password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoFocus
        />
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button loading={busy} disabled={!password} onClick={() => onSubmit(password)}>
            Encrypt &amp; download
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function SharePanel({ sessions = [], profiles = [], getSessionMeta, onShowToast }) {
  const [selected, setSelected] = useState(() => new Set());
  const [includeProfile, setIncludeProfile] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(null);

  const collections = useMemo(
    () => sessions.filter((s) => s.type !== 'autosaved'),
    [sessions]
  );

  const toggle = (id) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAll = () => setSelected(new Set(collections.map((c) => c.id)));
  const clearAll = () => setSelected(new Set());

  const profileName = (id) => profiles.find((p) => p.id === id)?.name || 'Space';

  const profileIdOf = (collection) =>
    collection.profileId || getSessionMeta?.(collection.id)?.profileId || '';

  const doCreate = async (password) => {
    setBusy(true);
    setStatus(null);
    try {
      const chosen = collections.filter((c) => selected.has(c.id));
      const payload = {
        format: 'websave-encrypted-backup-v1',
        account: 'local',
        exportedAt: new Date().toISOString(),
        data: { sessions: chosen, searches: [] }
      };
      if (includeProfile) {
        payload.profiles = loadStore();
        payload.passwords = loadPasswords();
      }
      const envelope = await encryptBackup(payload, password, 'local');
      const filename = `websave-share-${new Date().toISOString().slice(0, 10)}.txt`;
      download(filename, envelope);
      setStatus({ type: 'success', text: `Shared ${chosen.length} collection(s). File downloaded.` });
      onShowToast?.('success', 'Encrypted share file created.');
    } catch (err) {
      setStatus({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
      setModalOpen(false);
    }
  };

  return (
    <Card className="p-5 space-y-4">
      <div className="flex items-center gap-2">
        <ShareNetwork className="w-5 h-5 text-slate-500 dark:text-slate-400" />
        <h3 className="text-base font-semibold text-gray-900 dark:text-white">Share collections</h3>
      </div>

      <p className="text-sm text-gray-600">
        Pick the collections to share, optionally include this Space’s settings, and set a password.
        WebSave downloads an encrypted <code className="text-xs">.txt</code> file. The recipient
        imports it with <strong className="font-medium text-gray-900 dark:text-white">Upload &amp; decrypt</strong>{" "}
        above — no account or link required.
      </p>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Button size="sm" variant="secondary" onClick={selectAll} disabled={collections.length === 0}>
            Select all
          </Button>
          <Button size="sm" variant="ghost" onClick={clearAll} disabled={selected.size === 0}>
            Clear all
          </Button>
        </div>
        <span className="text-[11px] text-gray-500">
          {selected.size} of {collections.length} selected
        </span>
      </div>

      {collections.length === 0 ? (
        <p className="text-sm text-gray-500">No collections to share yet.</p>
      ) : (
        <div className="divide-y divide-[color-mix(in_srgb,var(--nb-ink)_18%,transparent)] max-h-72 overflow-y-auto">
          {collections.map((c) => (
            <label
              key={c.id}
              className="flex items-center justify-between gap-3 px-4 py-2.5 cursor-pointer hover:bg-gray-50 dark:hover:bg-slate-800/50"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <input
                  type="checkbox"
                  checked={selected.has(c.id)}
                  onChange={() => toggle(c.id)}
                  className="rounded border-gray-300 text-brand-600"
                />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-gray-900 dark:text-white truncate">{c.name}</p>
                  <p className="text-[11px] text-gray-500 truncate">
                    {profileName(profileIdOf(c))} · {(c.tabs || []).length} link
                    {(c.tabs || []).length === 1 ? '' : 's'}
                  </p>
                </div>
              </div>
            </label>
          ))}
        </div>
      )}

      <label className="flex items-start gap-2 text-xs text-gray-600 cursor-pointer">
        <input
          type="checkbox"
          checked={includeProfile}
          onChange={(e) => setIncludeProfile(e.target.checked)}
          className="mt-0.5 rounded border-gray-300 text-brand-600"
        />
        <span>
          Include Space settings (folders, tags, cookies, proxies, and saved passwords). Leave off to
          share only the selected collections.
        </span>
      </label>

      {status && (
        <StatusBanner type={status.type === 'success' ? 'success' : 'error'}>
          {status.text}
        </StatusBanner>
      )}

      <Button onClick={() => setModalOpen(true)} disabled={selected.size === 0}>
        <Lock className="w-4 h-4" />
        Create encrypted share file
      </Button>

      <PasswordModal
        open={modalOpen}
        busy={busy}
        onClose={() => setModalOpen(false)}
        onSubmit={doCreate}
      />
    </Card>
  );
}