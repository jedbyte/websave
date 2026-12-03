import React, { useEffect, useMemo, useState } from 'react';
import { Key, Plus, Trash, PencilSimple, Copy, Eye, EyeSlash, X, MagnifyingGlass } from '@phosphor-icons/react';
import PageHeader from './ui/PageHeader';
import Card from './ui/Card';
import Button from './ui/Button';
import IconButton from './ui/IconButton';
import Input from './ui/Input';
import TextArea from './ui/TextArea';
import ConfirmDialog from './ui/ConfirmDialog';
import {
  loadPasswords,
  savePasswords,
  createPasswordEntry,
  passwordLabel
} from '../lib/passwordStore';

const EMPTY = { title: '', username: '', password: '', url: '', notes: '' };

export default function PasswordsView({ profiles = [], activeProfileId = '', onShowToast }) {
  const [items, setItems] = useState(loadPasswords);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [draft, setDraft] = useState(EMPTY);
  const [revealed, setRevealed] = useState({});
  const [confirmDelete, setConfirmDelete] = useState(null);

  useEffect(() => {
    savePasswords(items);
  }, [items]);

  const activeProfileName =
    profiles.find((p) => p.id === activeProfileId)?.name || 'Default';

  const scopedItems = useMemo(
    () => items.filter((entry) => (entry.profileId || '') === (activeProfileId || '')),
    [items, activeProfileId]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return scopedItems;
    return scopedItems.filter((entry) =>
      `${entry.title} ${entry.username} ${entry.url}`.toLowerCase().includes(q)
    );
  }, [scopedItems, query]);

  const openNew = () => {
    setEditing(null);
    setDraft(EMPTY);
    setOpen(true);
  };

  const openEdit = (entry) => {
    setEditing(entry);
    setDraft({
      title: entry.title || '',
      username: entry.username || '',
      password: entry.password || '',
      url: entry.url || '',
      notes: entry.notes || ''
    });
    setOpen(true);
  };

  const save = () => {
    if (!draft.title.trim() && !draft.username.trim()) {
      onShowToast?.('error', 'Enter a title or username.');
      return;
    }
    const title = draft.title.trim() || draft.username.trim();
    if (editing) {
      setItems((prev) =>
        prev.map((entry) =>
          entry.id === editing.id
            ? {
                ...entry,
                ...draft,
                title,
                profileId: activeProfileId || '',
                updatedAt: new Date().toISOString()
              }
            : entry
        )
      );
    } else {
      setItems((prev) => [
        createPasswordEntry({ ...draft, title, profileId: activeProfileId || '' }),
        ...prev
      ]);
    }
    setOpen(false);
    setEditing(null);
    setDraft(EMPTY);
    onShowToast?.('success', editing ? 'Login updated.' : 'Login saved.');
  };

  const copy = async (value, message) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      onShowToast?.('success', message || 'Copied.');
    } catch {
      onShowToast?.('error', 'Unable to copy.');
    }
  };

  return (
    <div className="ws-page space-y-6 max-w-4xl">
      <PageHeader
        icon={Key}
        title="Passwords"
        subtitle="Store logins locally and copy them when you need them. Included in encrypted backups."
        actions={
          <Button onClick={openNew}>
            <Plus className="w-4 h-4" />
            New login
          </Button>
        }
      />

      <Card className="p-4 bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700">
        <div className="flex items-start gap-2.5">
          <Key className="w-4 h-4 text-slate-500 dark:text-slate-400 mt-0.5 shrink-0" />
          <p className="text-xs text-slate-700 dark:text-slate-300">
            Passwords are stored in this browser only and are never sent anywhere. Use an encrypted
            backup file to move them to another device.
          </p>
        </div>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] text-gray-500">
          Showing logins for <span className="font-medium text-gray-700 dark:text-slate-300">{activeProfileName}</span>
        </span>
      </div>

      <div className="toolbar !mt-0">
        <div className="search-box">
          <MagnifyingGlass size={16} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search logins..."
          />
        </div>
        <span className="result-count">
          {filtered.length} login{filtered.length === 1 ? '' : 's'}
        </span>
      </div>

      {filtered.length === 0 ? (
        <Card className="p-8 text-center">
          <Key className="w-8 h-8 text-gray-300 mx-auto mb-2" />
          <p className="text-sm text-gray-600">
            {scopedItems.length === 0
              ? 'No saved logins for this profile yet.'
              : 'No logins match your search.'}
          </p>
          {scopedItems.length === 0 && (
            <div className="mt-3">
              <Button onClick={openNew}>Save your first login</Button>
            </div>
          )}
        </Card>
      ) : (
        <Card className="divide-y divide-[color-mix(in_srgb,var(--nb-ink)_18%,transparent)] overflow-hidden">
          {filtered.map((entry) => {
            const show = revealed[entry.id];
            return (
              <div key={entry.id} className="px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-gray-900 dark:text-white truncate">{passwordLabel(entry)}</p>
                  <p className="text-xs text-gray-500 truncate">
                    {entry.username || 'No username'}
                    {entry.url ? ` · ${entry.url}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => copy(entry.username, 'Username copied.')}
                    disabled={!entry.username}
                  >
                    <Copy className="w-3.5 h-3.5" />
                    User
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => copy(entry.password, 'Password copied.')}
                    disabled={!entry.password}
                  >
                    <Copy className="w-3.5 h-3.5" />
                    Pass
                  </Button>
                  <IconButton
                    label={show ? 'Hide password' : 'Show password'}
                    onClick={() => setRevealed((prev) => ({ ...prev, [entry.id]: !prev[entry.id] }))}
                  >
                    {show ? <EyeSlash className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </IconButton>
                  <IconButton label="Edit login" onClick={() => openEdit(entry)}>
                    <PencilSimple className="w-4 h-4" />
                  </IconButton>
                  <IconButton label="Delete login" variant="danger" onClick={() => setConfirmDelete(entry)}>
                    <Trash className="w-4 h-4" />
                  </IconButton>
                </div>
                {show && entry.password && (
                  <p className="w-full text-xs font-mono text-gray-700 dark:text-slate-300 break-all bg-gray-50 dark:bg-slate-800 rounded-lg px-3 py-2">
                    {entry.password}
                  </p>
                )}
              </div>
            );
          })}
        </Card>
      )}

      {open && (
        <div
          className="fixed inset-0 z-[60] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={editing ? 'Edit login' : 'New login'}
            className="nb-panel bg-white dark:bg-slate-900 w-full max-w-md p-6 animate-nb-pop max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold text-gray-900 dark:text-white">{editing ? 'Edit login' : 'New login'}</h3>
              <IconButton label="Close" onClick={() => setOpen(false)}>
                <X className="w-5 h-5" />
              </IconButton>
            </div>
            <div className="space-y-3">
              <Input label="Title" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="GitHub" autoFocus />
              <Input label="Username or email" value={draft.username} onChange={(e) => setDraft({ ...draft, username: e.target.value })} placeholder="you@example.com" />
              <Input label="Password" type="password" value={draft.password} onChange={(e) => setDraft({ ...draft, password: e.target.value })} placeholder="••••••••" />
              <Input label="Website (optional)" value={draft.url} onChange={(e) => setDraft({ ...draft, url: e.target.value })} placeholder="https://github.com" />
              <TextArea label="Notes (optional)" rows={3} value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} />
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button onClick={save}>{editing ? 'Save changes' : 'Save login'}</Button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={confirmDelete !== null}
        title="Delete login?"
        message={confirmDelete ? `"${passwordLabel(confirmDelete)}" will be permanently removed.` : ''}
        confirmLabel="Delete"
        onConfirm={() => {
          const id = confirmDelete?.id;
          setConfirmDelete(null);
          if (id) {
            setItems((prev) => prev.filter((entry) => entry.id !== id));
            onShowToast?.('success', 'Login deleted.');
          }
        }}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}