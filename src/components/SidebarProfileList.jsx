import React, { useState } from 'react';
import { Check, PencilSimple, Plus, Trash, X } from '@phosphor-icons/react';
import ConfirmDialog from './ui/ConfirmDialog';

export default function SidebarProfileList({
  profiles,
  activeProfileId,
  spaceCounts = {},
  onSelect,
  onAdd,
  onUpdate,
  onDelete
}) {
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(null);

  const submitNew = () => {
    const name = newName.trim();
    if (name) {
      onAdd?.({ name });
      setNewName('');
      setCreating(false);
    }
  };

  const submitRename = () => {
    const name = editName.trim();
    if (name && editingId) onUpdate?.(editingId, { name });
    setEditingId(null);
    setEditName('');
  };

  return (
    <div className="mb-3">
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-[.08em] text-slate-500 dark:text-slate-400">
          Spaces
        </span>
        <button
          type="button"
          onClick={() => {
            setCreating((v) => !v);
            setNewName('');
          }}
          className="inline-flex items-center gap-0.5 rounded px-1 text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          aria-label="New space"
        >
          <Plus size={13} />
          New
        </button>
      </div>

      <ul className="space-y-0.5">
        {profiles.map((p) => {
          const isActive = p.id === activeProfileId;
          const isEditing = editingId === p.id;
          return (
            <li key={p.id}>
              {isEditing ? (
                <div className="flex items-center gap-1 px-1">
                  <input
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') submitRename();
                      if (e.key === 'Escape') setEditingId(null);
                    }}
                    autoFocus
                    className="min-w-0 flex-1 rounded-md border border-[var(--nb-ink)] bg-white dark:bg-slate-800 px-2 py-1 text-xs text-slate-800 dark:text-white focus:outline-none focus:shadow-[0_0_0_3px_var(--nb-focus-color)]"
                  />
                  <button
                    type="button"
                    onClick={submitRename}
                    className="p-1 text-success-600 dark:text-emerald-400 hover:bg-success-50 dark:hover:bg-emerald-950/50 rounded"
                    aria-label="Save name"
                  >
                    <Check size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingId(null)}
                    className="p-1 text-slate-400 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded"
                    aria-label="Cancel"
                  >
                    <X size={14} />
                  </button>
                </div>
              ) : (
                <div
                  className={`group flex items-center gap-1 rounded-md px-2.5 py-1.5 transition-[transform,box-shadow,background-color] duration-[90ms] ease-[steps(1,end)] ${
                    isActive
                      ? 'bg-white dark:bg-slate-800 border border-[var(--nb-ink)] shadow-nb-xs text-slate-900 dark:text-white'
                      : 'border border-transparent hover:border-[var(--nb-ink)] hover:bg-white dark:hover:bg-slate-800 hover:shadow-nb-xs text-[#4b4944] dark:text-slate-300'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelect?.(p.id)}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: p.color || '#0068fa' }}
                    />
                    <span
                      className={`truncate text-[13px] ${
                        isActive
                          ? 'font-semibold text-slate-900 dark:text-white'
                          : 'font-medium text-[#4b4944] dark:text-slate-300'
                      }`}
                    >
                      {p.name}
                    </span>
                  </button>
                  {typeof spaceCounts[p.id] === 'number' && spaceCounts[p.id] > 0 && (
                    <span className="text-[11px] text-[#78756e] dark:text-slate-400 tabular-nums group-hover:hidden">
                      {spaceCounts[p.id]}
                    </span>
                  )}
                  <div className="hidden group-hover:flex group-focus-within:flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(p.id);
                        setEditName(p.name);
                      }}
                      className="p-1 text-slate-400 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300 rounded"
                      aria-label={`Rename ${p.name}`}
                    >
                      <PencilSimple size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(p)}
                      disabled={profiles.length <= 1}
                      className="p-1 text-slate-400 dark:text-slate-400 hover:text-danger-600 dark:hover:text-red-400 rounded disabled:opacity-30"
                      aria-label={`Delete ${p.name}`}
                    >
                      <Trash size={13} />
                    </button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {creating && (
        <div className="mt-1.5 flex items-center gap-1 px-1">
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') submitNew();
              if (e.key === 'Escape') setCreating(false);
            }}
            placeholder="Space name"
            autoFocus
            className="min-w-0 flex-1 rounded-md border border-[var(--nb-ink)] bg-white dark:bg-slate-800 px-2 py-1 text-xs text-slate-800 dark:text-white focus:outline-none focus:shadow-[0_0_0_3px_var(--nb-focus-color)]"
          />
          <button
            type="button"
            onClick={submitNew}
            className="p-1 text-success-600 dark:text-emerald-400 hover:bg-success-50 dark:hover:bg-emerald-950/50 rounded"
            aria-label="Create space"
          >
            <Check size={14} />
          </button>
          <button
            type="button"
            onClick={() => setCreating(false)}
            className="p-1 text-slate-400 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded"
            aria-label="Cancel"
          >
            <X size={14} />
          </button>
        </div>
      )}

      <ConfirmDialog
        isOpen={confirmDelete !== null}
        title="Delete space?"
        message={
          confirmDelete
            ? `"${confirmDelete.name}" will be removed. Its collections move to the default space, and its cookies, cookie groups, and passwords are permanently deleted.`
            : ''
        }
        confirmLabel="Delete"
        onConfirm={() => {
          const id = confirmDelete?.id;
          setConfirmDelete(null);
          if (id) onDelete?.(id);
        }}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}