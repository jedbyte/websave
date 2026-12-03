import React, { useRef, useState } from 'react';
import { FileArrowDown, Lock, UploadSimple, X } from '@phosphor-icons/react';
import { exportAllJson, importJsonData } from '../db/sessionDb';
import { loadStore } from '../lib/profileStore';
import { loadPasswords, savePasswords } from '../lib/passwordStore';
import { getActivityLog } from '../lib/activityLog';
import { collectSecurityContext } from '../lib/securityContext';
import { encryptBackup, decryptBackup, isEncryptedEnvelope } from '../lib/encryptedBackup';
import Card from './ui/Card';
import Button from './ui/Button';
import Input from './ui/Input';
import StatusBanner from './ui/StatusBanner';
import ConfirmDialog from './ui/ConfirmDialog';
import ProGate, { ProBadge } from './ProGate';
import { SelectControl } from './ui/Select';

function download(filename, content) {
  const blob = new Blob([content], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function PasswordModal({ open, mode, onClose, onSubmit, busy }) {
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
        aria-label={mode === 'create' ? 'Encrypt backup file' : 'Decrypt backup file'}
        className="nb-panel bg-white w-full max-w-sm p-6 animate-nb-pop"
      >
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-base font-semibold text-gray-900">
            {mode === 'create' ? 'Encrypt backup file' : 'Enter backup password'}
          </h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600" aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </div>
        <p className="text-xs text-gray-500 mb-3">
          {mode === 'create'
            ? 'Choose a password to encrypt this backup file. You will need the same password to restore it.'
            : 'This backup file is encrypted. Enter the password used when it was created.'}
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
            {mode === 'create' ? 'Encrypt & download' : 'Decrypt & restore'}
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function BackupPanel({ auth, onShowToast, profiles = [], sessions = [], getSessionMeta }) {
  const fileRef = useRef(null);
  const [modal, setModal] = useState(null); // { mode, text }
  const [pendingRestore, setPendingRestore] = useState(null); // { type: 'json'|'encrypted', text }
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(null);
  const [importMode, setImportMode] = useState('merge'); // 'merge' | 'replace'
  const [exportScope, setExportScope] = useState('all'); // 'all' | profileId

  const account = auth?.uid || 'local';

  const profileIdOf = (session) =>
    session.profileId || getSessionMeta?.(session.id)?.profileId || '';

  const buildPayload = async () => {
    const all = await exportAllJson();
    let data = all;
    if (exportScope && exportScope !== 'all' && all && Array.isArray(all.sessions)) {
      data = {
        ...all,
        sessions: all.sessions.filter((s) => profileIdOf(s) === exportScope)
      };
    }
    return {
      format: 'websave-encrypted-backup-v1',
      account,
      exportedAt: new Date().toISOString(),
      data,
      profiles: loadStore(),
      passwords: loadPasswords(),
      activityLog: getActivityLog(),
      security: await collectSecurityContext()
    };
  };

  const doCreate = async (password) => {
    setBusy(true);
    setStatus(null);
    try {
      const envelope = await encryptBackup(await buildPayload(), password, account);
      const filename = `websave-backup-${new Date().toISOString().slice(0, 10)}.txt`;
      download(filename, envelope);
      setStatus({
        type: 'success',
        text: 'Encrypted backup file downloaded.'
      });
      onShowToast?.('success', 'Encrypted backup created.');
    } catch (err) {
      setStatus({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
      setModal(null);
    }
  };

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    e.target.value = '';
    if (isEncryptedEnvelope(text)) {
      setPendingRestore({ type: 'encrypted', text });
    } else {
      try {
        JSON.parse(text);
        setPendingRestore({ type: 'json', text });
      } catch {
        setStatus({ type: 'error', text: 'Selected file is not a valid WebSave backup.' });
      }
    }
  };

  const applyPayload = async (payload) => {
    const replace = importMode === 'replace';
    if (payload?.data) await importJsonData(payload.data, { replace });
    else await importJsonData(payload, { replace });
    if (payload?.profiles) {
      localStorage.setItem('osm_profile_store', JSON.stringify(payload.profiles));
    }
    if (Array.isArray(payload?.passwords)) {
      savePasswords(payload.passwords);
    }
    onShowToast?.('success', 'Backup restored.');
    setStatus({ type: 'success', text: 'Backup restored. Reloading workspace…' });
    setTimeout(() => window.location.reload(), 600);
  };

  const confirmFileRestore = async () => {
    const target = pendingRestore;
    setPendingRestore(null);
    if (!target) return;
    if (target.type === 'encrypted') {
      setModal({ mode: 'restore', text: target.text });
      return;
    }
    try {
      await applyPayload(JSON.parse(target.text));
    } catch (err) {
      setStatus({ type: 'error', text: `Restore failed: ${err.message}` });
    }
  };

  const doRestore = async (password) => {
    setBusy(true);
    setStatus(null);
    try {
      const payload = await decryptBackup(modal.text, password, account);
      await applyPayload(payload);
    } catch (err) {
      setStatus({ type: 'error', text: `Restore failed: ${err.message}` });
      setBusy(false);
      setModal(null);
    }
  };

  return (
    <Card className="p-5 space-y-4">
      <div className="flex items-center gap-2">
        <FileArrowDown className="w-5 h-5 text-slate-500 dark:text-slate-400" />
        <h3 className="text-base font-semibold text-gray-900">Portable backup files</h3>
      </div>

      <p className="text-sm text-gray-600">
        Download a password-protected <code className="text-xs">.txt</code> backup to move your
        workspace to another device. On the new device, upload the file and enter the same password
        to decrypt and restore it. No account or cloud sync is required.
      </p>

      <div className="flex flex-wrap gap-2">
        <ProGate compact featureName="Encrypted export">
          <Button onClick={() => setModal({ mode: 'create', text: null })}>
            <Lock className="w-4 h-4" />
            Download encrypted .txt
          </Button>
        </ProGate>
        <Button variant="secondary" onClick={() => fileRef.current?.click()}>
          <UploadSimple className="w-4 h-4" />
          Upload &amp; decrypt
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept=".txt,.json,text/plain,application/json"
          onChange={handleFile}
          className="hidden"
        />
      </div>

      <ProGate featureName="Advanced import/export" fallback={<div className="flex items-center justify-between gap-2 pt-1"><span className="text-xs text-gray-500">Selective export and merge/replace import.</span><ProBadge /></div>}>
        <div className="pt-3 mt-1 border-t border-[var(--nb-ink)] space-y-3">
          <div className="flex items-center gap-2">
            <h4 className="text-sm font-semibold text-gray-900 dark:text-white">Advanced import/export</h4>
            <ProBadge />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="text-xs text-gray-600">
              Export scope
              <SelectControl className="mt-1 w-full" value={exportScope} onChange={(e) => setExportScope(e.target.value)}>
                <option value="all">All Spaces</option>
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </SelectControl>
            </label>
            <label className="text-xs text-gray-600">
              Import mode
              <SelectControl className="mt-1 w-full" value={importMode} onChange={(e) => setImportMode(e.target.value)}>
                <option value="merge">Merge (keep existing)</option>
                <option value="replace">Replace (clear first)</option>
              </SelectControl>
            </label>
          </div>
          <p className="text-[11px] text-gray-500">Export scope applies to the encrypted .txt download. Import mode applies to both file uploads and encrypted restores.</p>
        </div>
      </ProGate>

      {status && (
        <StatusBanner type={status.type === 'success' ? 'success' : 'error'}>
          {status.text}
        </StatusBanner>
      )}

      <PasswordModal
        open={modal !== null}
        mode={modal?.mode}
        busy={busy}
        onClose={() => setModal(null)}
        onSubmit={(password) => {
          if (modal?.mode === 'create') doCreate(password);
          else doRestore(password);
        }}
      />

      <ConfirmDialog
        isOpen={pendingRestore !== null}
        title="Restore from backup file?"
        message="This will replace your current sessions. Current sessions and search history will be cleared first, and this cannot be undone without another backup."
        confirmLabel="Clear and restore"
        onConfirm={confirmFileRestore}
        onCancel={() => setPendingRestore(null)}
      />
    </Card>
  );
}
