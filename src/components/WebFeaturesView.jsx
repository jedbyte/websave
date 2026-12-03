import React, { useMemo, useState } from 'react';
import { Archive, DownloadSimple, ArrowCounterClockwise, Trash, Copy, MagnifyingGlass } from '@phosphor-icons/react';
import PageHeader from './ui/PageHeader';
import Card from './ui/Card';
import Button from './ui/Button';
import IconButton from './ui/IconButton';
import Input from './ui/Input';
import ConfirmDialog from './ui/ConfirmDialog';
import BackupPanel from './BackupPanel';
import SharePanel from './SharePanel';
import ProGate, { ProBadge } from './ProGate';
import { createBackup, deleteBackup, restoreBackup } from '../db/sessionDb';
import { findCrossSpaceDuplicates } from '../lib/duplicateFinder';

export default function WebFeaturesView({
  backups = [],
  sessions = [],
  profiles = [],
  getSessionMeta,
  onReloadLocal,
  onRemoveTab,
  onShowToast
}) {
  const [backupLabel, setBackupLabel] = useState('');
  const [confirmRestoreBackupId, setConfirmRestoreBackupId] = useState(null);
  const [confirmDeleteBackupId, setConfirmDeleteBackupId] = useState(null);

  const duplicateGroups = useMemo(
    () =>
      findCrossSpaceDuplicates(sessions, (c) =>
        c.profileId || getSessionMeta?.(c.id)?.profileId || ''
      ),
    [sessions, getSessionMeta]
  );

  const profileName = (id) => profiles.find((p) => p.id === id)?.name || 'Space';

  const handleRemoveDuplicate = async (collectionId, tabId) => {
    if (!onRemoveTab) return;
    await onRemoveTab(collectionId, tabId);
    await onReloadLocal?.();
  };

  const handleCreateBackup = async (e) => {
    e.preventDefault();
    await createBackup(backupLabel.trim());
    setBackupLabel('');
    onShowToast?.('success', 'Backup created.');
    await onReloadLocal?.();
  };

  const handleRestoreLocalBackup = async (id) => {
    setConfirmRestoreBackupId(null);
    const res = await restoreBackup(id);
    onShowToast?.(
      'success',
      `Restored ${res.importedSessions} session(s) and ${res.importedSearches} search log(s).`
    );
    await onReloadLocal?.();
  };

  const handleDeleteLocalBackup = async (id) => {
    setConfirmDeleteBackupId(null);
    await deleteBackup(id);
    onShowToast?.('success', 'Backup deleted.');
    await onReloadLocal?.();
  };

  const handleDownloadBackup = (backup) => {
    const blob = new Blob([JSON.stringify(backup.data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `websave-backup-${backup.createdAt.slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="ws-page space-y-6 max-w-4xl">
      <PageHeader
        title="Backups & Share"
        subtitle="Move your workspace between devices with a password-protected backup file, share selected collections, or keep local history before major changes."
      />

      {/* Local Backups */}
      <Card className="p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Archive className="w-5 h-5 text-slate-500 dark:text-slate-400" />
          <h3 className="text-base font-semibold text-gray-900 dark:text-white">Local backups</h3>
        </div>

        <form onSubmit={handleCreateBackup} className="flex flex-wrap items-center gap-3">
          <Input
            value={backupLabel}
            onChange={(e) => setBackupLabel(e.target.value)}
            placeholder="Backup name (optional)"
            className="flex-1 min-w-[200px]"
          />
          <Button type="submit">Create backup</Button>
        </form>

        {backups.length === 0 ? (
          <p className="text-sm text-gray-500">
            No backups yet. Create a named backup before making major changes.
          </p>
        ) : (
          <div className="divide-y divide-[color-mix(in_srgb,var(--nb-ink)_18%,transparent)] overflow-hidden">
            {backups.map((b) => (
              <div
                key={b.id}
                className="px-4 py-3 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-medium text-gray-900 dark:text-white">{b.label}</p>
                  <p className="text-xs text-gray-500">
                    {new Date(b.createdAt).toLocaleString()} · {b.sessionCount} sessions ·{' '}
                    {b.linkCount} links
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setConfirmRestoreBackupId(b.id)}
                  >
                    <ArrowCounterClockwise className="w-3.5 h-3.5" />
                    Restore
                  </Button>
                  <IconButton label="Download JSON" onClick={() => handleDownloadBackup(b)}>
                    <DownloadSimple className="w-4 h-4" />
                  </IconButton>
                  <IconButton
                    label="Delete backup"
                    variant="danger"
                    onClick={() => setConfirmDeleteBackupId(b.id)}
                  >
                    <Trash className="w-4 h-4" />
                  </IconButton>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Portable Encrypted Backup Files */}
      <BackupPanel
        onShowToast={onShowToast}
        profiles={profiles}
        sessions={sessions}
        getSessionMeta={getSessionMeta}
      />

      {/* Advanced duplicate detection (Pro) */}
      <ProGate featureName="Duplicate detection" fallback={<Card className="p-5 flex items-center justify-between gap-3"><div className="flex items-center gap-2"><MagnifyingGlass className="w-5 h-5 text-slate-500 dark:text-slate-400" /><div><h3 className="text-base font-semibold text-gray-900 dark:text-white">Find duplicates across Spaces</h3><p className="text-xs text-gray-500">Scan every Space for the same link saved more than once.</p></div></div><ProBadge /></Card>}>
        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MagnifyingGlass className="w-5 h-5 text-slate-500 dark:text-slate-400" />
              <h3 className="text-base font-semibold text-gray-900 dark:text-white">Find duplicates across Spaces</h3>
            </div>
            <ProBadge />
          </div>
          {duplicateGroups.length === 0 ? (
            <p className="text-sm text-gray-500">No duplicate links found across your Spaces.</p>
          ) : (
            <div className="space-y-3 max-h-96 overflow-y-auto">
              <p className="text-xs text-gray-500">{duplicateGroups.length} duplicated link{duplicateGroups.length === 1 ? '' : 's'}.</p>
              {duplicateGroups.map((group) => (
                <div key={group.key} className="rounded-lg border border-[var(--nb-ink)] p-3 space-y-2">
                  <p className="text-xs font-medium text-gray-700 dark:text-slate-300 truncate">{group.url}</p>
                  <ul className="space-y-1">
                    {group.entries.map((entry, idx) => (
                      <li key={`${entry.collection.id}-${entry.tab.id || idx}`} className="flex items-center justify-between gap-2 text-xs">
                        <span className="min-w-0 truncate text-gray-600 dark:text-slate-400">
                          {profileName(entry.profileId)} · {entry.collection.name}
                        </span>
                        <span className="flex items-center gap-1 shrink-0">
                          <IconButton size="sm" label="Copy URL" onClick={() => { navigator.clipboard?.writeText(entry.tab.url); onShowToast?.('success', 'URL copied.'); }}>
                            <Copy className="w-3.5 h-3.5" />
                          </IconButton>
                          <IconButton size="sm" label="Remove duplicate" variant="danger" onClick={() => handleRemoveDuplicate(entry.collection.id, entry.tab.id)}>
                            <Trash className="w-3.5 h-3.5" />
                          </IconButton>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </Card>
      </ProGate>

      {/* Share selected collections (Pro) */}
      <ProGate featureName="Collection sharing" fallback={<Card className="p-5 flex items-center justify-between gap-3"><div><h3 className="text-base font-semibold text-gray-900 dark:text-white">Share collections</h3><p className="text-xs text-gray-500">Create encrypted share files for selected collections.</p></div><ProBadge /></Card>}>
        <SharePanel
          sessions={sessions}
          profiles={profiles}
          getSessionMeta={getSessionMeta}
          onShowToast={onShowToast}
        />
      </ProGate>

      {/* Cross-device guidance */}
      <Card className="p-5 space-y-3">
        <h3 className="text-base font-semibold text-gray-900 dark:text-white">Moving to another device</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-gray-600">
          <div>
            <strong className="block text-gray-900 dark:text-white mb-1">Sessions</strong>
            Download an encrypted backup here, then upload and decrypt it on the new device to
            restore every saved session.
          </div>
          <div>
            <strong className="block text-gray-900 dark:text-white mb-1">Cookies</strong>
            Open Cookies &amp; Groups and review, edit, export, or import the restored cookies.
            Browsers do not apply cookies automatically.
          </div>
          <div>
            <strong className="block text-gray-900 dark:text-white mb-1">Proxies</strong>
            Open Cookies &amp; Groups → Proxies and copy the restored endpoint into the browser or
            network configuration that should use it.
          </div>
        </div>
      </Card>

      <ConfirmDialog
        isOpen={confirmRestoreBackupId !== null}
        title="Restore this backup?"
        message="Current sessions and search history will be cleared first. The selected backup replaces them, and this cannot be undone without another backup."
        confirmLabel="Clear and restore"
        onConfirm={() => handleRestoreLocalBackup(confirmRestoreBackupId)}
        onCancel={() => setConfirmRestoreBackupId(null)}
      />

      <ConfirmDialog
        isOpen={confirmDeleteBackupId !== null}
        title="Delete backup?"
        message="This backup will be permanently removed."
        confirmLabel="Delete"
        onConfirm={() => handleDeleteLocalBackup(confirmDeleteBackupId)}
        onCancel={() => setConfirmDeleteBackupId(null)}
      />
    </div>
  );
}