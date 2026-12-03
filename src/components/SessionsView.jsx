import React, { useEffect, useMemo, useState } from 'react';
import {
  CaretDown,
  CaretUp,
  Clock,
  Copy,
  ArrowSquareOut,
  Heart,
  Stack,
  GridFour,
  List,
  Minus,
  Plus,
  ArrowCounterClockwise,
  Rows,
  MagnifyingGlass,
  SlidersHorizontal,
  Trash,
  DownloadSimple,
  FolderSimple,
  Selection
} from '@phosphor-icons/react';
import SessionCard from './SessionCard';
import Button from './ui/Button';
import Card from './ui/Card';
import Chip from './ui/Chip';
import EmptyState from './ui/EmptyState';
import IconButton from './ui/IconButton';
import Input from './ui/Input';
import { SelectControl } from './ui/Select';
import DatePicker from './ui/DatePicker';
import ConfirmDialog from './ui/ConfirmDialog';
import { getFaviconUrl } from '../db/sessionDb';
import { useEnv } from '../context/EnvContext';
import { useSubscription } from '../context/SubscriptionContext';
import { RECOVERY_LIMITS } from '../lib/features';
import ProGate from './ProGate';

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'favorites', label: 'Favorites' },
  { id: 'recovery', label: 'Recovery' }
];

function matchesQuery(session, query, domain) {
  const q = query.trim().toLowerCase();
  const d = domain.trim().toLowerCase();
  if (q) {
    const hay = `${session.name} ${session.notes || ''} ${(session.tabs || [])
      .map((t) => `${t.title} ${t.url} ${t.description || ''}`)
      .join(' ')}`.toLowerCase();
    if (!hay.includes(q)) return false;
  }
  if (d) {
    const hasDomain = (session.tabs || []).some((t) => {
      try {
        return new URL(t.url).hostname.toLowerCase().includes(d);
      } catch {
        return false;
      }
    });
    if (!hasDomain) return false;
  }
  return true;
}

export default function SessionsView({
  profile,
  activeProfileId,
  profiles = [],
  sessions = [],
  snapshots = [],
  stats = {},
  initialFilter = 'all',
  onNewCollection,
  onDelete,
  onRename,
  onUpdateNotes,
  onToggleLove,
  onAddTabs,
  onRemoveTab,
  onReorder,
  onDedupe,
  onUpdateTabNote,
  onCopyLink,
  onSetSessionProfile,
  onRestoreSnapshot,
  onDeleteSnapshot,
  onRecoverAll,
  searchRef,
  onShowToast
}) {
  const { env } = useEnv();
  const { isPro } = useSubscription();
  const [filter, setFilter] = useState(initialFilter);
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState('recent');
  const [viewMode, setViewMode] = useState(() => localStorage.getItem('ws_view_mode') || 'board');
  const [forceCollapsed, setForceCollapsed] = useState(null);

  useEffect(() => {
    setFilter(initialFilter);
  }, [initialFilter]);

  useEffect(() => {
    localStorage.setItem('ws_view_mode', viewMode);
  }, [viewMode]);

  const [showAdvanced, setShowAdvanced] = useState(false);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [domain, setDomain] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [expandedSnapshot, setExpandedSnapshot] = useState(null);
  const [confirmDeleteSnapshot, setConfirmDeleteSnapshot] = useState(null);
  const [confirmRecoverAll, setConfirmRecoverAll] = useState(false);

  // Bulk management (Pro)
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [bulkTargetProfile, setBulkTargetProfile] = useState(activeProfileId || '');

  const toggleSelected = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const clearSelection = () => {
    setSelectedIds(new Set());
    setSelectionMode(false);
  };

  const handleBulkMove = async () => {
    if (!onSetSessionProfile || !bulkTargetProfile) return;
    for (const s of selectedSessions) {
      await onSetSessionProfile(s.id, bulkTargetProfile);
    }
    onShowToast?.('success', `Moved ${selectedSessions.length} collection(s).`);
    clearSelection();
  };

  const handleBulkDelete = async () => {
    if (!onDelete) return;
    const count = selectedSessions.length;
    for (const s of selectedSessions) {
      await onDelete(s.id);
    }
    onShowToast?.('success', `Deleted ${count} collection(s).`);
    clearSelection();
  };

  const handleBulkExport = () => {
    const blob = new Blob([JSON.stringify(selectedSessions, null, 2)], {
      type: 'application/json'
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `websave-collections-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onShowToast?.('success', `Exported ${selectedSessions.length} collection(s).`);
  };

  const filteredSessions = useMemo(() => {
    const list = sessions.filter((s) => {
      if (!matchesQuery(s, query, domain)) return false;
      if (favoritesOnly && !(s.tabs || []).some((t) => t.loved)) return false;
      const day = String(s.updatedAt || s.createdAt || '').slice(0, 10);
      if (dateFrom && day && day < dateFrom) return false;
      if (dateTo && day && day > dateTo) return false;
      return true;
    });

    const sorted = [...list];
    if (sortBy === 'name') {
      sorted.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    } else if (sortBy === 'tabs') {
      sorted.sort((a, b) => (b.tabs || []).length - (a.tabs || []).length);
    } else {
      sorted.sort(
        (a, b) =>
          new Date(b.updatedAt || b.createdAt || 0).getTime() -
          new Date(a.updatedAt || a.createdAt || 0).getTime()
      );
    }
    return sorted;
  }, [sessions, query, domain, dateFrom, dateTo, favoritesOnly, sortBy]);

  const selectedSessions = useMemo(
    () => filteredSessions.filter((s) => selectedIds.has(s.id)),
    [filteredSessions, selectedIds]
  );

  const favorites = useMemo(() => {
    return sessions
      .map((session) => ({
        session,
        tabs: (session.tabs || []).filter((t) => t.loved)
      }))
      .filter((group) => group.tabs.length > 0)
      .filter((group) => matchesQuery(group.session, query, domain));
  }, [sessions, query, domain]);

  const favoriteCount = useMemo(
    () => sessions.reduce((n, s) => n + (s.tabs || []).filter((t) => t.loved).length, 0),
    [sessions]
  );

  const copyTabUrl = async (url) => {
    try {
      await navigator.clipboard.writeText(url);
      onShowToast?.('success', 'URL copied.');
    } catch {
      onShowToast?.('error', 'Unable to copy URL.');
    }
  };

  const totalCollections = stats.sessions ?? sessions.length;
  const totalTabs = stats.links ?? 0;
  const totalFavorites = stats.favorites ?? favoriteCount;

  return (
    <div className="ws-page space-y-5">
      {/* Toby-inspired Space Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3">
        <div className="flex items-center gap-3 min-w-0">
          <span
            className="w-3.5 h-3.5 rounded-full shrink-0 ring-4 ring-white shadow-2xs"
            style={{ backgroundColor: profile?.color || '#0068fa' }}
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
              <h1 className="text-xl sm:text-2xl font-semibold text-gray-950 dark:text-white tracking-tight truncate">
                {profile?.name || 'Space'}
              </h1>
              <span className="text-xs text-[#78756e]">
                {totalCollections} {totalCollections === 1 ? 'Collection' : 'Collections'} ·{' '}
                {totalTabs} {totalTabs === 1 ? 'tab' : 'tabs'}
                {totalFavorites > 0 ? ` · ${totalFavorites} fav` : ''}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onNewCollection && (
            <Button onClick={onNewCollection}>
              <Plus className="w-4 h-4" />
              New Collection
            </Button>
          )}
        </div>
      </div>

      {/* Unified Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {FILTERS.map((f) => (
            <Chip
              key={f.id}
              active={filter === f.id}
              onClick={() => setFilter(f.id)}
              count={
                f.id === 'all'
                  ? sessions.length
                  : f.id === 'favorites'
                  ? favoriteCount
                  : snapshots.length
              }
            >
              {f.label}
            </Chip>
          ))}
        </div>

        {(filter === 'all' || filter === 'favorites') && (
          <div className="flex flex-wrap items-center gap-2">
            {filter === 'all' && (
              <>
                <SelectControl
                  aria-label="Sort collections"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="w-44"
                >
                  <option value="recent">Recently updated</option>
                  <option value="name">Name (A–Z)</option>
                  <option value="tabs">Most tabs</option>
                </SelectControl>

                <div
                  className="inline-flex items-center rounded-md border border-[var(--nb-ink)] bg-[var(--ws-surface-muted)] p-0.5"
                  role="group"
                  aria-label="Collection view mode"
                >
                  <button
                    type="button"
                    onClick={() => setViewMode('board')}
                    className={`inline-flex items-center justify-center gap-1 rounded border px-2 py-1 text-xs font-semibold min-w-[70px] transition-[transform,box-shadow,background-color] duration-[90ms] ease-[steps(1,end)] ${
                      viewMode === 'board'
                        ? 'border-[var(--nb-ink)] bg-white text-gray-900 dark:bg-slate-900 dark:text-white'
                        : 'border-transparent text-[#78756e] dark:text-slate-400 hover:text-gray-900 dark:hover:text-white'
                    }`}
                    title="Board view (tab cards)"
                  >
                    <GridFour className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Board</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    className={`inline-flex items-center justify-center gap-1 rounded border px-2 py-1 text-xs font-semibold min-w-[70px] transition-[transform,box-shadow,background-color] duration-[90ms] ease-[steps(1,end)] ${
                      viewMode === 'list'
                        ? 'border-[var(--nb-ink)] bg-white text-gray-900 dark:bg-slate-900 dark:text-white'
                        : 'border-transparent text-[#78756e] dark:text-slate-400 hover:text-gray-900 dark:hover:text-white'
                    }`}
                    title="List view"
                  >
                    <List className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">List</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('compact')}
                    className={`inline-flex items-center justify-center gap-1 rounded border px-2 py-1 text-xs font-semibold min-w-[70px] transition-[transform,box-shadow,background-color] duration-[90ms] ease-[steps(1,end)] ${
                      viewMode === 'compact'
                        ? 'border-[var(--nb-ink)] bg-white text-gray-900 dark:bg-slate-900 dark:text-white'
                        : 'border-transparent text-[#78756e] dark:text-slate-400 hover:text-gray-900 dark:hover:text-white'
                    }`}
                    title="Compact grid"
                  >
                    <Rows className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Compact</span>
                  </button>
                </div>

                {(viewMode === 'board' || viewMode === 'list') && (
                  <div className="inline-flex items-center rounded-md border border-[var(--nb-ink)] bg-[var(--ws-surface-muted)] p-0.5">
                    <button
                      type="button"
                      onClick={() => setForceCollapsed(false)}
                      className="p-1 rounded-md text-[#78756e] dark:text-slate-400 hover:text-gray-900 dark:hover:text-white hover:bg-[#f5f4f0] dark:hover:bg-slate-700"
                      title="Expand all collections"
                      aria-label="Expand all collections"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setForceCollapsed(true)}
                      className="p-1 rounded-md text-[#78756e] dark:text-slate-400 hover:text-gray-900 dark:hover:text-white hover:bg-[#f5f4f0] dark:hover:bg-slate-700"
                      title="Collapse all collections"
                      aria-label="Collapse all collections"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </>
            )}

            <Button
              size="sm"
              variant={showAdvanced ? 'secondary' : 'ghost'}
              onClick={() => setShowAdvanced((v) => !v)}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Filter
              {showAdvanced ? (
                <CaretUp className="w-3.5 h-3.5" />
              ) : (
                <CaretDown className="w-3.5 h-3.5" />
              )}
            </Button>

            {filter === 'all' && (
              <ProGate compact featureName="Bulk actions">
                <Button
                  size="sm"
                  variant={selectionMode ? 'secondary' : 'ghost'}
                  onClick={() => (selectionMode ? clearSelection() : setSelectionMode(true))}
                >
                  <Selection className="w-3.5 h-3.5" />
                  {selectionMode ? 'Done' : 'Select'}
                </Button>
              </ProGate>
            )}
          </div>
        )}
      </div>

      {(filter === 'all' || filter === 'favorites') && (
        <div className="toolbar !mt-0 !mb-2">
          <div className="search-box">
            <MagnifyingGlass size={15} className="text-[#78756e] shrink-0" />
            <input
              id="collections-search-input"
              ref={searchRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter collections & tabs in this Space..."
            />
            <kbd>/</kbd>
          </div>
          <span className="result-count">
            {filter === 'all'
              ? `${filteredSessions.length} collection${filteredSessions.length === 1 ? '' : 's'}`
              : `${favoriteCount} favorite${favoriteCount === 1 ? '' : 's'}`}
          </span>
        </div>
      )}

      {showAdvanced && (filter === 'all' || filter === 'favorites') && (
        <Card className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <Input
            label="Domain"
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            placeholder="example.com"
          />
          <DatePicker
            label="From date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
          />
          <DatePicker
            label="To date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
          />
          <label className="flex items-end gap-2 pb-2 text-xs text-gray-600 cursor-pointer">
            <input
              type="checkbox"
              checked={favoritesOnly}
              onChange={(e) => setFavoritesOnly(e.target.checked)}
              className="rounded border-gray-300 text-brand-600"
            />
            Favorites only
          </label>
        </Card>
      )}

      {selectionMode && filter === 'all' && (
        <Card className="p-3 flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm font-medium text-gray-700 dark:text-slate-200">{selectedIds.size} selected</span>
          <div className="flex flex-wrap items-center gap-2">
            <SelectControl aria-label="Move to Space" className="w-40" value={bulkTargetProfile} onChange={(e) => setBulkTargetProfile(e.target.value)}>
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </SelectControl>
            <Button size="sm" variant="secondary" disabled={selectedIds.size === 0} onClick={handleBulkMove}>
              <FolderSimple className="w-3.5 h-3.5" />
              Move
            </Button>
            <Button size="sm" variant="secondary" disabled={selectedIds.size === 0} onClick={handleBulkExport}>
              <DownloadSimple className="w-3.5 h-3.5" />
              Export
            </Button>
            <Button size="sm" variant="danger" disabled={selectedIds.size === 0} onClick={handleBulkDelete}>
              <Trash className="w-3.5 h-3.5" />
              Delete
            </Button>
          </div>
        </Card>
      )}

      {filter === 'all' &&
        (filteredSessions.length ? (
          <div
            className={
              viewMode === 'compact'
                ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4'
                : 'space-y-4'
            }
          >
            {filteredSessions.map((s) => (
              <div key={s.id} className={selectionMode ? 'flex items-start gap-2' : ''}>
                {selectionMode && (
                  <input
                    type="checkbox"
                    checked={selectedIds.has(s.id)}
                    onChange={() => toggleSelected(s.id)}
                    className="mt-3 h-4 w-4 shrink-0 rounded border-gray-300 text-brand-600"
                    aria-label={`Select ${s.name}`}
                  />
                )}
                <div className="min-w-0 flex-1">
                  <SessionCard
                    session={s}
                    viewMode={viewMode}
                    forceCollapsed={forceCollapsed}
                    onDelete={onDelete}
                    onRename={onRename}
                    onUpdateNotes={onUpdateNotes}
                    onToggleLove={onToggleLove}
                    onAddTabs={onAddTabs}
                    onRemoveTab={onRemoveTab}
                    onReorder={onReorder}
                    onDedupe={onDedupe}
                    onUpdateTabNote={onUpdateTabNote}
                    onCopyLink={onCopyLink}
                  />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={Stack}
            title={sessions.length === 0 ? 'No collections in this Space' : 'No collections match'}
            hint={
              sessions.length === 0
                ? 'Save a group of websites to access them anytime.'
                : 'Try a broader search or clear the advanced filters.'
            }
            action={
              sessions.length === 0 ? (
                onNewCollection ? (
                  <Button onClick={onNewCollection}>
                    <Plus className="w-4 h-4" />
                    New Collection
                  </Button>
                ) : null
              ) : (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setQuery('');
                    setDomain('');
                    setDateFrom('');
                    setDateTo('');
                    setFavoritesOnly(false);
                  }}
                >
                  Clear filters
                </Button>
              )
            }
          />
        ))}

      {filter === 'favorites' &&
        (favorites.length ? (
          <div className="space-y-3">
            {favorites.map(({ session, tabs }) => (
              <Card key={session.id} className="p-4">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Heart className="w-4 h-4 text-loved-500 shrink-0" />
                    <h3 className="text-sm font-semibold text-gray-900 truncate">{session.name}</h3>
                    <span className="text-[11px] text-gray-400 shrink-0">
                      {tabs.length} favorite{tabs.length === 1 ? '' : 's'}
                    </span>
                  </div>
                </div>
                <ul className="divide-y divide-gray-100">
                  {tabs.map((tab) => {
                    const iconUrl =
                      tab.favIconUrl || getFaviconUrl(tab.url, env.ENABLE_EXTERNAL_FAVICONS);
                    return (
                      <li
                        key={tab.id}
                        className="flex items-center justify-between gap-2 py-2"
                      >
                        <a
                          href={tab.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-2.5 min-w-0 flex-1 text-sm text-gray-700 hover:text-brand-600"
                          title={tab.url}
                        >
                          {iconUrl ? (
                            <img
                              src={iconUrl}
                              alt=""
                              className="w-4 h-4 rounded-sm shrink-0"
                              onError={(e) => {
                                e.currentTarget.style.display = 'none';
                              }}
                            />
                          ) : null}
                          <span className="truncate">{tab.title || tab.url}</span>
                        </a>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <IconButton
                            size="sm"
                            label="Copy link URL"
                            onClick={() => copyTabUrl(tab.url)}
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </IconButton>
                          <a
                            href={tab.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1 text-brand-600 hover:bg-brand-50 rounded-lg"
                            aria-label="Open link"
                            title="Open link"
                          >
                            <ArrowSquareOut className="w-3.5 h-3.5" />
                          </a>
                          <IconButton
                            size="sm"
                            label="Remove from favorites"
                            onClick={() => onToggleLove(session.id, tab.id)}
                          >
                            <Heart className="w-3.5 h-3.5 fill-current text-loved-500" />
                          </IconButton>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </Card>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={Heart}
            title={favoriteCount === 0 ? 'No favorites yet' : 'No favorites match'}
            hint={
              favoriteCount === 0
                ? 'Click the heart icon next to any link in a session to save it here.'
                : 'Try a different search term or clear the domain filter.'
            }
          />
        ))}

      {filter === 'recovery' && (
        <div className="space-y-4">
          {onRecoverAll && snapshots.length > 0 && (
            <Card className="p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-gray-900">Recover everything</p>
                <p className="text-xs text-gray-500 mt-0.5">
                  Deletes all saved sessions, recovery snapshots, and local backups, then restores
                  {isPro
                    ? 'up to 50 snapshots from the last 90 days'
                    : 'the latest snapshot from the last 24 hours'}
                  as saved sessions grouped by profile.
                </p>
              </div>
              <Button variant="danger" onClick={() => setConfirmRecoverAll(true)}>
                <ArrowCounterClockwise className="w-4 h-4" />
                Recover everything
              </Button>
            </Card>
          )}

          {snapshots.length === 0 ? (
            <EmptyState
              icon={Clock}
              title="No recovery snapshots yet"
              hint={
                isPro
                  ? 'Pro: up to 50 snapshots from the last 90 days appear here.'
                  : 'Free: the latest snapshot from the last 24 hours appears here.'
              }
            />
          ) : (
            <div className="space-y-3">
              {snapshots.map((snapshot) => {
                const tabs = snapshot.tabs || [];
                const isOpen = expandedSnapshot === snapshot.id;
                const timeLabel = new Date(
                  snapshot.updatedAt || snapshot.createdAt
                ).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                return (
                  <Card key={snapshot.id} className="p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-gray-900 truncate">
                          {snapshot.name || `Snapshot · ${timeLabel}`}
                        </p>
                        <p className="text-xs text-gray-500 mt-0.5">
                          {timeLabel} · {tabs.length} link{tabs.length === 1 ? '' : 's'}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => setExpandedSnapshot(isOpen ? null : snapshot.id)}
                        >
                          {isOpen ? (
                            <>
                              <CaretUp className="w-3.5 h-3.5" />
                              Hide links
                            </>
                          ) : (
                            <>
                              <CaretDown className="w-3.5 h-3.5" />
                              Review links
                            </>
                          )}
                        </Button>
                        {onRestoreSnapshot && (
                          <Button size="sm" onClick={() => onRestoreSnapshot(snapshot)}>
                            <ArrowCounterClockwise className="w-3.5 h-3.5" />
                            Restore
                          </Button>
                        )}
                        {onDeleteSnapshot && (
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() => setConfirmDeleteSnapshot(snapshot.id)}
                          >
                            <Trash className="w-3.5 h-3.5" />
                            Delete
                          </Button>
                        )}
                      </div>
                    </div>
                    {isOpen && (
                      <div className="pt-3 space-y-1.5">
                        {tabs.length === 0 ? (
                          <p className="text-xs text-gray-500">No links in this snapshot.</p>
                        ) : (
                          tabs.map((tab, idx) => (
                            <div
                              key={`${tab.id || tab.url}-${idx}`}
                              className="flex items-center justify-between gap-3 py-1 text-xs"
                            >
                              <div className="min-w-0">
                                <p className="font-medium text-gray-800 truncate">
                                  {tab.title || tab.url}
                                </p>
                                <p className="text-gray-500 truncate">{tab.url}</p>
                              </div>
                              <a
                                href={tab.url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-brand-600 hover:underline shrink-0"
                              >
                                <ArrowSquareOut className="w-3 h-3" />
                                Open
                              </a>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        isOpen={confirmRecoverAll}
        title="Recover everything?"
        message="This permanently deletes all saved sessions, recovery snapshots, and local backups, then restores every recovery snapshot as saved sessions. This cannot be undone."
        confirmLabel="Delete and recover"
        onConfirm={() => {
          setConfirmRecoverAll(false);
          onRecoverAll?.();
        }}
        onCancel={() => setConfirmRecoverAll(false)}
      />

      <ConfirmDialog
        isOpen={confirmDeleteSnapshot !== null}
        title="Delete recovery snapshot?"
        message="This snapshot will be permanently removed. Your saved sessions will not be affected."
        confirmLabel="Delete snapshot"
        onConfirm={() => {
          const id = confirmDeleteSnapshot;
          setConfirmDeleteSnapshot(null);
          if (id) onDeleteSnapshot?.(id);
        }}
        onCancel={() => setConfirmDeleteSnapshot(null)}
      />
    </div>
  );
}
