import React, { useEffect, useState } from 'react';
import {
  ArrowSquareOut,
  Heart,
  Trash,
  PencilSimple,
  Check,
  X,
  Plus,
  Copy,
  CaretDown,
  CaretRight,
  CaretUp,
  DotsSixVertical,
  FileText
} from '@phosphor-icons/react';
import { getFaviconUrl, parseBulkUrls } from '../db/sessionDb';
import { useEnv } from '../context/EnvContext';
import Card from './ui/Card';
import Button from './ui/Button';
import IconButton from './ui/IconButton';
import ConfirmDialog from './ui/ConfirmDialog';

function formatRelativeTime(iso) {
  if (!iso) return '';
  const diffSec = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}d ago`;
  return new Date(iso).toLocaleDateString();
}

function getDomainHost(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export default function SessionCard({
  session,
  viewMode = 'board',
  compact = false,
  forceCollapsed = null,
  isHighlighted = false,
  selectionMode = false,
  selected = false,
  onToggleSelect,
  onDelete,
  onRename,
  onToggleLove,
  onCopyLink,
  onAddTabs,
  onRemoveTab,
  onReorder,
  onDedupe,
  onUpdateNotes,
  onUpdateTabNote
}) {
  const { env } = useEnv();
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(session.name);
  const [collapsed, setCollapsed] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [addingLink, setAddingLink] = useState(false);
  const [newLinkInput, setNewLinkInput] = useState('');
  const [copiedTabId, setCopiedTabId] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const [dragIndex, setDragIndex] = useState(null);
  const [editingNotes, setEditingNotes] = useState(false);
  const [draftNotes, setDraftNotes] = useState(session.notes || '');
  const [noteTabId, setNoteTabId] = useState(null);
  const [draftTabNote, setDraftTabNote] = useState('');

  const tabs = session.tabs || [];
  const isAutosave = session.type === 'autosaved';
  const canReorder = !isAutosave && tabs.length > 1 && Boolean(onReorder);
  const isSectionView = viewMode === 'board' || viewMode === 'list';
  const visibleTabs = isSectionView || expanded ? tabs : tabs.slice(0, 4);

  useEffect(() => {
    setDraftName(session.name);
  }, [session.name]);

  useEffect(() => {
    setDraftNotes(session.notes || '');
  }, [session.notes]);

  useEffect(() => {
    if (forceCollapsed !== null) {
      setCollapsed(forceCollapsed);
    }
  }, [forceCollapsed]);

  const saveNotes = () => {
    onUpdateNotes?.(session.id, draftNotes.trim());
    setEditingNotes(false);
  };

  const saveTabNote = (tabId) => {
    onUpdateTabNote?.(session.id, tabId, draftTabNote.trim());
    setNoteTabId(null);
  };

  const seenUrls = new Set();
  let dupCount = 0;
  for (const t of tabs) {
    if (seenUrls.has(t.url)) dupCount += 1;
    else seenUrls.add(t.url);
  }
  const dedupedTabs = tabs.filter((t, i) => tabs.findIndex((x) => x.url === t.url) === i);

  const handleDropTab = (targetIndex) => {
    if (dragIndex === null || dragIndex === targetIndex) {
      setDragIndex(null);
      return;
    }
    const next = [...tabs];
    const [moved] = next.splice(dragIndex, 1);
    next.splice(targetIndex, 0, moved);
    setDragIndex(null);
    onReorder?.(session.id, next);
  };

  const handleSaveName = () => {
    if (draftName.trim() && draftName.trim() !== session.name) {
      onRename(session.id, draftName.trim());
    }
    setEditing(false);
  };

  const handleOpenAll = () => {
    tabs.forEach((tab) => {
      window.open(tab.url, '_blank', 'noopener,noreferrer');
    });
  };

  const handleCopy = () => {
    onCopyLink(session);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleCopyTabUrl = (tab) => {
    navigator.clipboard.writeText(tab.url);
    setCopiedTabId(tab.id);
    setTimeout(() => setCopiedTabId(null), 1200);
  };

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    const parsed = parseBulkUrls(newLinkInput, env.ENABLE_EXTERNAL_FAVICONS, true);
    if (parsed.length === 0) return;
    await onAddTabs(session.id, parsed);
    setNewLinkInput('');
    setAddingLink(false);
  };

  const handleDrop = async (e) => {
    e.preventDefault();
    setDragOver(false);
    if (isAutosave) return;
    const dropped = e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain');
    if (!dropped) return;
    const parsed = parseBulkUrls(dropped, env.ENABLE_EXTERNAL_FAVICONS, true);
    if (parsed.length > 0 && onAddTabs) {
      await onAddTabs(session.id, parsed);
    }
  };

  const typeLabel = isAutosave ? 'AutoSave' : session.type === 'daily' ? 'Today' : 'Saved';
  const typeBadge = isAutosave
    ? 'bg-autosave-50 text-autosave-700 border-autosave-200 dark:bg-purple-950/50 dark:text-purple-300 dark:border-purple-800/70'
    : session.type === 'daily'
    ? 'bg-brand-50 text-brand-700 border-brand-200 dark:bg-brand-950/50 dark:text-brand-300 dark:border-brand-800/70'
    : 'bg-[#f5f4f0] text-[#5c5953] border-[#e6e4dd] dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';

  const renderHeaderTitle = () =>
    editing ? (
      <div className="flex items-center gap-1.5 flex-1 min-w-0">
        <input
          type="text"
          value={draftName}
          onChange={(e) => setDraftName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleSaveName();
            if (e.key === 'Escape') setEditing(false);
          }}
          autoFocus
          className="flex-1 min-w-0 text-sm font-semibold px-2.5 py-1 border border-[var(--nb-ink)] rounded-lg bg-white focus:outline-none focus:shadow-[0_0_0_3px_var(--nb-focus-color)]"
        />
        <IconButton label="Save name" variant="success" onClick={handleSaveName}>
          <Check className="w-4 h-4" />
        </IconButton>
        <IconButton
          label="Cancel"
          variant="danger"
          onClick={() => {
            setDraftName(session.name);
            setEditing(false);
          }}
        >
          <X className="w-4 h-4" />
        </IconButton>
      </div>
    ) : (
      <div className="flex items-center gap-1.5 min-w-0 group/title">
        <h3 className="text-[15px] font-semibold text-gray-900 dark:text-white truncate" title={session.name}>
          {session.name}
        </h3>
        {!isAutosave && (
          <button
            type="button"
            onClick={() => {
              setDraftName(session.name);
              setEditing(true);
            }}
            className="text-gray-400 hover:text-brand-600 p-0.5 rounded opacity-0 group-hover/title:opacity-100 focus:opacity-100 transition-opacity"
            title="Rename collection"
            aria-label="Rename collection"
          >
            <PencilSimple className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    );

  const renderTabFavicon = (tab, host) => {
    const iconUrl = tab.favIconUrl || getFaviconUrl(tab.url, env.ENABLE_EXTERNAL_FAVICONS);
    if (iconUrl) {
      return (
        <img
          src={iconUrl}
          alt=""
          className="w-4 h-4 rounded-sm shrink-0"
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
        />
      );
    }
    return (
      <span className="w-4 h-4 rounded-sm bg-[#f5f4f0] border border-[#e6e4dd] text-[9px] font-semibold text-[#5c5953] flex items-center justify-center shrink-0 uppercase">
        {(host || 'w').charAt(0)}
      </span>
    );
  };

  // --- Toby-inspired Board & Session Buddy-inspired List section layout ---
  if (isSectionView) {
    return (
      <section
        id={session.id}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        className={`rounded-xl border-2 bg-white transition-[box-shadow] overflow-hidden ${
          selected
            ? 'border-[var(--nb-ink)] ring-2 ring-brand-500 shadow-nb-lg'
            : dragOver
            ? 'border-brand-500 ring-2 ring-brand-500/40 bg-brand-50/10'
            : isHighlighted
            ? 'border-[var(--nb-ink)] ring-2 ring-brand-500/40 shadow-nb-lg'
            : 'border-[var(--nb-ink)] shadow-nb-md'
        }`}
      >
        {/* Collection Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-[#fafaf8] dark:bg-slate-800">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            {!isAutosave && (selectionMode || selected) && (
              <input
                type="checkbox"
                checked={selected}
                readOnly
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleSelect?.(e.shiftKey);
                }}
                className="w-4 h-4 rounded border-gray-300 text-brand-600 focus:ring-brand-500 shrink-0"
                aria-label="Select collection"
              />
            )}
            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#78756e] hover:bg-[#ebe9e2] hover:text-gray-900 shrink-0 transition-colors"
              aria-label={collapsed ? 'Expand collection' : 'Collapse collection'}
            >
              {collapsed ? (
                <CaretRight className="w-4 h-4" />
              ) : (
                <CaretDown className="w-4 h-4" />
              )}
            </button>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 min-w-0">
                {session.color && (
                  <span
                    className="h-3 w-3 shrink-0 rounded-full border border-[var(--nb-ink)]"
                    style={{ backgroundColor: session.color }}
                    title="Collection color"
                    aria-hidden="true"
                  />
                )}
                {renderHeaderTitle()}
                <span
                  className={`text-[10px] font-medium px-2 py-0.5 rounded-full border shrink-0 ${typeBadge}`}
                >
                  {typeLabel}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#78756e] mt-0.5">
                <span>
                  {tabs.length} {tabs.length === 1 ? 'tab' : 'tabs'}
                </span>
                <span>·</span>
                <span title={new Date(session.updatedAt || session.createdAt).toLocaleString()}>
                  {formatRelativeTime(session.updatedAt || session.createdAt)}
                </span>
                {session.notes && !editingNotes && (
                  <>
                    <span>·</span>
                    <span className="truncate max-w-md text-[#5c5953]">{session.notes}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Collection Quick Actions */}
          <div className="flex items-center gap-1 shrink-0">
            <Button
              size="sm"
              variant="secondary"
              onClick={handleOpenAll}
              disabled={tabs.length === 0}
              title="Open all tabs in this collection"
            >
              <ArrowSquareOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Open all</span>
            </Button>

            {onAddTabs && !isAutosave && (
              <IconButton
                size="sm"
                label="Add tab to collection"
                onClick={() => {
                  setCollapsed(false);
                  setAddingLink((prev) => !prev);
                }}
                className={addingLink ? '!bg-brand-50 !text-brand-600 dark:!bg-brand-950/70 dark:!text-brand-300' : ''}
              >
                <Plus className="w-4 h-4" />
              </IconButton>
            )}

            {!isAutosave && onUpdateNotes && (
              <IconButton
                size="sm"
                label="Edit collection note"
                onClick={() => {
                  setCollapsed(false);
                  setDraftNotes(session.notes || '');
                  setEditingNotes((v) => !v);
                }}
                className={session.notes ? '!text-brand-600 dark:!text-brand-400' : ''}
              >
                <FileText className="w-4 h-4" />
              </IconButton>
            )}

            <IconButton
              size="sm"
              label={copied ? 'Copied link' : 'Copy collection link'}
              onClick={handleCopy}
              className={copied ? '!text-success-600 !bg-success-50' : ''}
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            </IconButton>

            {!isAutosave && (
              <IconButton
                size="sm"
                variant="danger"
                label="Delete collection"
                onClick={() => setConfirmDelete(true)}
              >
                <Trash className="w-4 h-4" />
              </IconButton>
            )}
          </div>
        </div>

        {/* Collection Body */}
        {!collapsed && (
          <div className="p-4 space-y-3">
            {editingNotes && (
              <div className="flex items-start gap-1.5">
                <textarea
                  value={draftNotes}
                  onChange={(e) => setDraftNotes(e.target.value)}
                  rows={2}
                  autoFocus
                  placeholder="Add a note for this collection…"
                  className="flex-1 min-w-0 text-sm px-3 py-2 border border-[var(--nb-ink)] rounded-lg bg-white focus:outline-none focus:shadow-[0_0_0_3px_var(--nb-focus-color)]"
                />
                <IconButton label="Save note" variant="success" onClick={saveNotes}>
                  <Check className="w-4 h-4" />
                </IconButton>
                <IconButton
                  label="Cancel"
                  onClick={() => {
                    setDraftNotes(session.notes || '');
                    setEditingNotes(false);
                  }}
                >
                  <X className="w-4 h-4" />
                </IconButton>
              </div>
            )}

            {addingLink && (
              <form onSubmit={handleAddSubmit} className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={newLinkInput}
                  onChange={(e) => setNewLinkInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      setAddingLink(false);
                      setNewLinkInput('');
                    }
                  }}
                  placeholder="Paste URL or Title | URL…"
                  autoFocus
                  className="flex-1 min-w-0 text-sm px-3 py-1.5 border border-[var(--nb-ink)] rounded-lg bg-white focus:outline-none focus:shadow-[0_0_0_3px_var(--nb-focus-color)]"
                />
                <Button type="submit" size="sm">
                  Add
                </Button>
                <IconButton
                  label="Cancel"
                  onClick={() => {
                    setAddingLink(false);
                    setNewLinkInput('');
                  }}
                >
                  <X className="w-3.5 h-3.5" />
                </IconButton>
              </form>
            )}

            {dupCount > 0 && !isAutosave && onDedupe && (
              <button
                type="button"
                onClick={() => onDedupe(session.id, dedupedTabs)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200 hover:bg-amber-100 px-3 py-1.5 rounded-lg transition-colors"
              >
                <Copy className="w-3.5 h-3.5" />
                Remove {dupCount} duplicate tab{dupCount === 1 ? '' : 's'}
              </button>
            )}

            {tabs.length === 0 ? (
              <p className="text-xs text-[#78756e] py-2">
                No tabs in this collection yet. Click + above or drag a URL here to add one.
              </p>
            ) : viewMode === 'board' ? (
              /* Toby-inspired horizontal Tab Card Grid */
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
                {tabs.map((tab, index) => {
                  const host = getDomainHost(tab.url);
                  return (
                    <div
                      key={tab.id}
                      draggable={canReorder}
                      onDragStart={(e) => {
                        if (!canReorder) return;
                        setDragIndex(index);
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      onDragEnd={() => setDragIndex(null)}
                      onDragOver={(e) => {
                        if (!canReorder) return;
                        e.preventDefault();
                        e.stopPropagation();
                      }}
                      onDrop={(e) => {
                        if (!canReorder) return;
                        e.preventDefault();
                        e.stopPropagation();
                        handleDropTab(index);
                      }}
                      className={`group relative flex flex-col justify-between gap-2 rounded-lg border-2 border-[var(--nb-ink)] bg-white p-3 shadow-nb-xs transition-[transform,box-shadow] duration-[90ms] ease-[steps(1,end)] hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-nb-sm ${
                        dragIndex === index ? 'opacity-50' : ''
                      }`}
                    >
                      <div className="flex items-start gap-2 min-w-0">
                        <a
                          href={tab.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-2 min-w-0 flex-1 text-[13px] font-medium text-gray-900 dark:text-white hover:text-brand-600 dark:hover:text-brand-400"
                          title={tab.url}
                        >
                          {renderTabFavicon(tab, host)}
                          <span className="truncate">{tab.title || host}</span>
                        </a>
                        <IconButton
                          size="sm"
                          label={tab.loved ? 'Remove from favorites' : 'Favorite this link'}
                          onClick={() => onToggleLove(session.id, tab.id)}
                          className={`shrink-0 -mt-0.5 -mr-1 ${
                            tab.loved
                              ? '!text-loved-600 !bg-loved-50 opacity-100'
                              : 'text-gray-300 hover:!text-loved-500 opacity-0 group-hover:opacity-100'
                          }`}
                        >
                          <Heart className={`w-3.5 h-3.5 ${tab.loved ? 'fill-current' : ''}`} />
                        </IconButton>
                      </div>

                      <div className="flex items-center justify-between gap-2 min-h-[20px]">
                        <span className="text-[11px] text-[#78756e] truncate">
                          {tab.description || host}
                        </span>
                        <div className="flex items-center gap-0.5 shrink-0 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                          <IconButton
                            size="sm"
                            label={copiedTabId === tab.id ? 'Copied URL' : 'Copy link URL'}
                            onClick={() => handleCopyTabUrl(tab)}
                            className={
                              copiedTabId === tab.id
                                ? '!text-success-600 !bg-success-50 opacity-100'
                                : 'text-gray-400 hover:!text-gray-700'
                            }
                          >
                            {copiedTabId === tab.id ? (
                              <Check className="w-3 h-3" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </IconButton>
                          {onUpdateTabNote && (
                            <IconButton
                              size="sm"
                              label={tab.description ? 'Edit note' : 'Add note'}
                              onClick={() => {
                                setNoteTabId(noteTabId === tab.id ? null : tab.id);
                                setDraftTabNote(tab.description || '');
                              }}
                              className={
                                tab.description
                                  ? '!text-brand-600 !bg-brand-50 dark:!text-brand-300 dark:!bg-brand-950/70'
                                  : 'text-gray-400 hover:!text-gray-700 dark:text-slate-400 dark:hover:!text-slate-200'
                              }
                            >
                              <FileText className="w-3 h-3" />
                            </IconButton>
                          )}
                          {onRemoveTab && !isAutosave && (
                            <IconButton
                              size="sm"
                              variant="danger"
                              label="Remove link from collection"
                              onClick={() => onRemoveTab(session.id, tab.id)}
                            >
                              <X className="w-3 h-3" />
                            </IconButton>
                          )}
                        </div>
                      </div>

                      {noteTabId === tab.id && (
                        <div className="mt-1 flex items-center gap-1 pt-1.5">
                          <input
                            type="text"
                            value={draftTabNote}
                            onChange={(e) => setDraftTabNote(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') saveTabNote(tab.id);
                              if (e.key === 'Escape') setNoteTabId(null);
                            }}
                            placeholder="Add note…"
                            autoFocus
                            className="flex-1 min-w-0 text-xs px-2 py-1 border border-[var(--nb-ink)] rounded-md bg-white focus:outline-none focus:shadow-[0_0_0_3px_var(--nb-focus-color)]"
                          />
                          <IconButton
                            size="sm"
                            label="Save note"
                            variant="success"
                            onClick={() => saveTabNote(tab.id)}
                          >
                            <Check className="w-3 h-3" />
                          </IconButton>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              /* Session Buddy-inspired List View */
              <ul className="divide-y divide-gray-100">
                {tabs.map((tab, index) => {
                  const host = getDomainHost(tab.url);
                  return (
                    <li
                      key={tab.id}
                      draggable={canReorder}
                      onDragStart={(e) => {
                        if (!canReorder) return;
                        setDragIndex(index);
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      onDragEnd={() => setDragIndex(null)}
                      onDragOver={(e) => {
                        if (!canReorder) return;
                        e.preventDefault();
                        e.stopPropagation();
                      }}
                      onDrop={(e) => {
                        if (!canReorder) return;
                        e.preventDefault();
                        e.stopPropagation();
                        handleDropTab(index);
                      }}
                      className={`group flex flex-col gap-1.5 py-2 px-2 rounded-lg hover:bg-[#fafaf8] transition-colors ${
                        dragIndex === index ? 'opacity-50' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          {canReorder && (
                            <DotsSixVertical className="w-3.5 h-3.5 text-gray-300 hover:text-gray-500 cursor-grab active:cursor-grabbing shrink-0" />
                          )}
                          <a
                            href={tab.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-2.5 min-w-0 flex-1 text-sm text-gray-800 hover:text-brand-600"
                            title={tab.url}
                          >
                            {renderTabFavicon(tab, host)}
                            <span className="truncate font-medium">{tab.title || host}</span>
                            {tab.description && (
                              <span className="hidden md:inline truncate text-xs text-[#78756e]">
                                — {tab.description}
                              </span>
                            )}
                          </a>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <span className="text-[11px] text-[#78756e] hidden sm:inline">
                            {host}
                          </span>
                          <IconButton
                            size="sm"
                            label={copiedTabId === tab.id ? 'Copied URL' : 'Copy link URL'}
                            onClick={() => handleCopyTabUrl(tab)}
                            className={
                              copiedTabId === tab.id
                                ? '!text-success-600 !bg-success-50 opacity-100'
                                : 'text-gray-300 hover:!text-gray-600 opacity-0 group-hover:opacity-100'
                            }
                          >
                            {copiedTabId === tab.id ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </IconButton>
                          <IconButton
                            size="sm"
                            label={tab.loved ? 'Remove from favorites' : 'Favorite this link'}
                            onClick={() => onToggleLove(session.id, tab.id)}
                            className={
                              tab.loved
                                ? '!text-loved-600 !bg-loved-50 opacity-100'
                                : 'text-gray-300 hover:!text-loved-500 opacity-0 group-hover:opacity-100'
                            }
                          >
                            <Heart className={`w-3.5 h-3.5 ${tab.loved ? 'fill-current' : ''}`} />
                          </IconButton>
                          {onUpdateTabNote && (
                            <IconButton
                              size="sm"
                              label={tab.description ? 'Edit note' : 'Add note'}
                              onClick={() => {
                                setNoteTabId(noteTabId === tab.id ? null : tab.id);
                                setDraftTabNote(tab.description || '');
                              }}
                              className={
                                tab.description
                                  ? '!text-brand-600 !bg-brand-50 dark:!text-brand-300 dark:!bg-brand-950/70 opacity-100'
                                  : 'text-gray-300 hover:!text-gray-600 dark:text-slate-500 dark:hover:!text-slate-200 opacity-0 group-hover:opacity-100'
                              }
                            >
                              <FileText className="w-3.5 h-3.5" />
                            </IconButton>
                          )}
                          {onRemoveTab && !isAutosave && (
                            <IconButton
                              size="sm"
                              variant="danger"
                              label="Remove link from collection"
                              onClick={() => onRemoveTab(session.id, tab.id)}
                              className="opacity-0 group-hover:opacity-100"
                            >
                              <X className="w-3.5 h-3.5" />
                            </IconButton>
                          )}
                        </div>
                      </div>

                      {noteTabId === tab.id && (
                        <div className="flex items-center gap-1.5 pl-6">
                          <input
                            type="text"
                            value={draftTabNote}
                            onChange={(e) => setDraftTabNote(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') saveTabNote(tab.id);
                              if (e.key === 'Escape') setNoteTabId(null);
                            }}
                            placeholder="Note for this link…"
                            autoFocus
                            className="flex-1 min-w-0 text-xs px-2.5 py-1.5 border border-[var(--nb-ink)] rounded-lg bg-white focus:outline-none focus:shadow-[0_0_0_3px_var(--nb-focus-color)]"
                          />
                          <IconButton
                            size="sm"
                            label="Save note"
                            variant="success"
                            onClick={() => saveTabNote(tab.id)}
                          >
                            <Check className="w-3.5 h-3.5" />
                          </IconButton>
                          <IconButton size="sm" label="Cancel" onClick={() => setNoteTabId(null)}>
                            <X className="w-3.5 h-3.5" />
                          </IconButton>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}

        <ConfirmDialog
          isOpen={confirmDelete}
          title="Delete collection?"
          message={`"${session.name}" and its ${tabs.length} tab${tabs.length === 1 ? '' : 's'} will be permanently removed.`}
          confirmLabel="Delete"
          onConfirm={() => {
            setConfirmDelete(false);
            onDelete(session.id);
          }}
          onCancel={() => setConfirmDelete(false)}
        />
      </section>
    );
  }

  // --- Compact 3-column summary card view ---
  return (
    <Card
      id={session.id}
      hover
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={handleDrop}
      className={`flex flex-col justify-between p-5 rounded-xl ${
        selected
          ? 'ring-2 ring-brand-500 border-brand-300'
          : dragOver
          ? 'ring-2 ring-brand-500/40 bg-brand-50/20'
          : isHighlighted
          ? 'ring-2 ring-brand-500/40 shadow-card-hover'
          : ''
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-2 mb-3">
          <div className="min-w-0 flex-1">
            {renderHeaderTitle()}
            <p
              className="text-[11px] text-gray-500 mt-0.5"
              title={new Date(session.updatedAt || session.createdAt).toLocaleString()}
            >
              {formatRelativeTime(session.updatedAt || session.createdAt)} · {tabs.length}{' '}
              {tabs.length === 1 ? 'tab' : 'tabs'}
            </p>
          </div>
          <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full border shrink-0 ${typeBadge}`}>
            {typeLabel}
          </span>
        </div>

        {session.notes && <p className="text-xs text-gray-600 mb-3 line-clamp-2">{session.notes}</p>}

        <ul className="space-y-1">
          {visibleTabs.map((tab) => {
            const host = getDomainHost(tab.url);
            return (
              <li key={tab.id}>
                <a
                  href={tab.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs text-gray-700 hover:bg-[#fafaf8] hover:text-brand-600"
                  title={tab.url}
                >
                  {renderTabFavicon(tab, host)}
                  <span className="truncate">{tab.title || host}</span>
                </a>
              </li>
            );
          })}
        </ul>

        {tabs.length > 4 && (
          <button
            type="button"
            onClick={() => setExpanded(!expanded)}
            className="mt-2 w-full flex items-center justify-center gap-1 text-xs font-medium text-brand-600 hover:bg-brand-50 py-1 rounded-lg"
          >
            {expanded ? (
              <>
                <CaretUp className="w-3.5 h-3.5" /> Show less
              </>
            ) : (
              <>
                <CaretDown className="w-3.5 h-3.5" /> Show {tabs.length - 4} more
              </>
            )}
          </button>
        )}
      </div>

      <div className="mt-4 pt-3 flex items-center justify-between gap-2">
        <Button size="sm" onClick={handleOpenAll} disabled={tabs.length === 0}>
          <ArrowSquareOut className="w-3.5 h-3.5" />
          Open all
        </Button>
        <div className="flex items-center gap-1">
          <IconButton
            size="sm"
            label={copied ? 'Copied!' : 'Copy link'}
            onClick={handleCopy}
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          </IconButton>
          {!isAutosave && (
            <IconButton
              size="sm"
              variant="danger"
              label="Delete collection"
              onClick={() => setConfirmDelete(true)}
            >
              <Trash className="w-3.5 h-3.5" />
            </IconButton>
          )}
        </div>
      </div>

      <ConfirmDialog
        isOpen={confirmDelete}
        title="Delete collection?"
        message={`"${session.name}" and its ${tabs.length} tab${tabs.length === 1 ? '' : 's'} will be permanently removed.`}
        confirmLabel="Delete"
        onConfirm={() => {
          setConfirmDelete(false);
          onDelete(session.id);
        }}
        onCancel={() => setConfirmDelete(false)}
      />
    </Card>
  );
}
