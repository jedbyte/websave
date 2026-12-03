import React, { useEffect, useMemo, useState } from 'react';
import { Link, UploadSimple, X } from '@phosphor-icons/react';
import { parseBulkUrls } from '../db/sessionDb';
import Button from './ui/Button';
import Input from './ui/Input';
import Select from './ui/Select';
import TextArea from './ui/TextArea';

const COLORS = [
  { hex: '#8b5cf6', tone: 'purple' },
  { hex: '#3b82f6', tone: 'blue' },
  { hex: '#06b6d4', tone: 'cyan' },
  { hex: '#10b981', tone: 'green' },
  { hex: '#84cc16', tone: 'lime' },
  { hex: '#f59e0b', tone: 'amber' },
  { hex: '#f97316', tone: 'orange' },
  { hex: '#ef4444', tone: 'red' },
  { hex: '#ec4899', tone: 'pink' },
  { hex: '#64748b', tone: 'slate' }
];

export default function SessionComposer({
  sessions = [],
  profiles = [],
  activeProfileId = '',
  onClose,
  onSubmit
}) {
  const [name, setName] = useState('');
  const [notes, setNotes] = useState('');
  const [rawUrls, setRawUrls] = useState('');
  const [target, setTarget] = useState('new');
  const [profileId, setProfileId] = useState(activeProfileId);
  const [favoriteAll, setFavoriteAll] = useState(false);
  const [color, setColor] = useState(COLORS[0].hex);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setProfileId(activeProfileId);
  }, [activeProfileId]);

  useEffect(() => {
    if (!onClose) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const parsedTabs = useMemo(
    () => (rawUrls.trim() ? parseBulkUrls(rawUrls, true, true) : []),
    [rawUrls]
  );

  const savedSessions = sessions.filter((s) => s.type === 'saved');

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (parsedTabs.length === 0) {
      setError('Paste at least one valid URL.');
      return;
    }
    setSubmitting(true);
    try {
      await onSubmit?.({
        name: name.trim(),
        notes: notes.trim(),
        target,
        profileId: profileId || activeProfileId,
        favoriteAll,
        color,
        colorTone: COLORS.find((c) => c.hex === color)?.tone || null,
        tabs: parsedTabs
      });
      setName('');
      setNotes('');
      setRawUrls('');
      setFavoriteAll(false);
      setTarget('new');
      setColor(COLORS[0].hex);
    } catch (err) {
      setError(err.message || 'Failed to save session.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={submit}
      className="nb-panel bg-white dark:bg-slate-900 p-5 space-y-4 animate-nb-pop"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-base font-semibold text-gray-900 dark:text-white">New collection</div>
          <p className="mt-0.5 text-xs text-gray-500 dark:text-slate-400">
            Paste one or more URLs to create a collection, add to today, or append to an existing one.
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 dark:hover:bg-slate-800 hover:text-gray-700 dark:hover:text-slate-200"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Input
          label="Name (optional)"
          id="session-composer-name"
          autoFocus
          value={name}
          onChange={(e) => {
            setError('');
            setName(e.target.value);
          }}
          placeholder="e.g. Project Alpha Research"
        />

        {profiles.length > 0 && (
          <Select
            label="Space"
            value={profileId}
            onChange={(e) => setProfileId(e.target.value)}
            disabled={target !== 'new'}
          >
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        )}
      </div>

      {target === 'new' && (
        <div className="space-y-1.5">
          <label className="ws-field-label block text-xs font-medium text-gray-700 dark:text-slate-300">
            Collection color
          </label>
          <div className="flex flex-wrap items-center gap-2">
            {COLORS.map((c) => {
              const active = c.hex === color;
              return (
                <button
                  key={c.hex}
                  type="button"
                  onClick={() => setColor(c.hex)}
                  aria-label={`Use ${c.tone}`}
                  aria-pressed={active}
                  title={c.tone}
                  className={`h-7 w-7 rounded-full border-2 border-[var(--nb-ink)] transition-transform hover:scale-110 ${
                    active
                      ? 'ring-2 ring-offset-1 ring-[var(--nb-ink)] ring-offset-white dark:ring-offset-slate-900'
                      : ''
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              );
            })}
          </div>
        </div>
      )}

      <TextArea
        label="Websites (one URL per line, or Title | URL)"
        rows={4}
        value={rawUrls}
        onChange={(e) => {
          setError('');
          setRawUrls(e.target.value);
        }}
        placeholder={'https://developer.mozilla.org\nReact Docs | https://react.dev'}
        className="[&_textarea]:font-mono"
      />

      <TextArea
        label="Note (optional)"
        rows={2}
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="What is this collection for? Notes are searchable across every Space."
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-slate-400">
          <Link className="w-3.5 h-3.5 text-brand-500" />
          {parsedTabs.length === 0
            ? 'Paste one or more valid URLs above'
            : `${parsedTabs.length} valid link${parsedTabs.length === 1 ? '' : 's'} ready`}
        </div>
        <label className="inline-flex items-center gap-2 text-xs text-gray-600 dark:text-slate-300 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={favoriteAll}
            onChange={(e) => setFavoriteAll(e.target.checked)}
            className="rounded border-gray-300 text-brand-600"
          />
          Favorite these links
        </label>
      </div>

      {error && <p className="text-xs text-danger-600">{error}</p>}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Select
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          className="w-56"
        >
          <option value="new">Create new collection</option>
          <option value="daily">Add to today</option>
          {savedSessions.map((s) => (
            <option key={s.id} value={s.id}>
              Add to {s.name}
            </option>
          ))}
        </Select>
        <Button type="submit" loading={submitting} disabled={parsedTabs.length === 0}>
          <UploadSimple className="w-4 h-4" />
          Save links
        </Button>
      </div>
    </form>
  );
}