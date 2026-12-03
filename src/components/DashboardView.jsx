import React from 'react';
import {
  CaretRight,
  Clock,
  ArrowSquareOut,
  Heart,
  Stack,
  GridFour,
  Plus,
  ShareNetwork
} from '@phosphor-icons/react';
import PageHeader from './ui/PageHeader';
import Card from './ui/Card';
import Button from './ui/Button';
import EmptyState from './ui/EmptyState';

function relativeTime(iso) {
  if (!iso) return '';
  const diffSec = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}d ago`;
  return new Date(iso).toLocaleDateString();
}

export default function DashboardView({
  stats = {},
  profiles = [],
  spaceCounts = {},
  onNavigate,
  onSelectSpace,
  onNewCollection,
  onOpenCollection
}) {
  const statCards = [
    { icon: GridFour, value: stats.spaces ?? 0, label: 'Spaces' },
    { icon: Stack, value: stats.collections ?? 0, label: 'Collections' },
    { icon: ArrowSquareOut, value: stats.links ?? 0, label: 'Tabs' },
    { icon: Heart, value: stats.favorites ?? 0, label: 'Favorites' },
    { icon: Clock, value: stats.recovery ?? 0, label: 'Recovery' }
  ];

  const profileName = (id) => profiles.find((p) => p.id === id)?.name || 'Space';

  const quickLinks = [
    { id: 'favorites', label: 'Favorites', icon: Heart },
    { id: 'recovery', label: 'Recovery', icon: Clock },
    { id: 'backups', label: 'Share', icon: ShareNetwork }
  ];

  return (
    <div className="ws-page space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageHeader
          title="Dashboard"
          subtitle="Everything you saved, across every Space on this device."
        />
        {onNewCollection && (
          <Button onClick={onNewCollection}>
            <Plus className="w-4 h-4" />
            New Collection
          </Button>
        )}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {statCards.map(({ icon: Icon, value, label }) => (
          <Card key={label} className="p-3.5">
            <div className="flex items-center gap-2 mb-2">
              <Icon className="h-5 w-5 text-slate-400 dark:text-slate-500" />
              <strong className="text-xl text-gray-900 dark:text-white leading-none">{value}</strong>
            </div>
            <span className="text-[11px] text-gray-500">{label}</span>
          </Card>
        ))}
      </div>

      {profiles.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-900 dark:text-white">Your Spaces</h2>
            <div className="flex flex-wrap gap-1.5">
              {quickLinks.map(({ id, label, icon: Icon }) => (
                <Button key={id} variant="ghost" size="sm" onClick={() => onNavigate?.(id)}>
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </Button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {profiles.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectSpace?.(p.id)}
                className="group flex items-center justify-between gap-3 rounded-lg border border-[var(--nb-ink)] bg-white p-3.5 text-left transition-colors hover:bg-gray-50 dark:bg-slate-800 dark:hover:bg-slate-700"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: p.color || '#0068fa' }}
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-gray-900 dark:text-white truncate">{p.name}</div>
                    <div className="text-xs text-[#78756e]">
                      {spaceCounts[p.id] || 0}{' '}
                      {(spaceCounts[p.id] || 0) === 1 ? 'collection' : 'collections'}
                    </div>
                  </div>
                </div>
                <CaretRight className="w-4 h-4 text-gray-300 group-hover:text-brand-600 shrink-0 transition-colors" />
              </button>
            ))}
          </div>
        </div>
      )}

      <Card className="p-5">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 className="text-base font-semibold text-gray-900 dark:text-white">Recent collections</h3>
          <Button variant="ghost" size="sm" onClick={() => onNavigate?.('sessions')}>
            View all
          </Button>
        </div>

        {stats.recent && stats.recent.length > 0 ? (
          <ul className="divide-y divide-[color-mix(in_srgb,var(--nb-ink)_18%,transparent)]">
            {stats.recent.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-gray-900 dark:text-white truncate">{c.name}</p>
                  <p className="text-xs text-gray-500 mt-0.5 truncate">
                    {profileName(c.profileId)} · {c.linkCount} link{c.linkCount === 1 ? '' : 's'} ·{' '}
                    {relativeTime(c.updatedAt)}
                  </p>
                </div>
                <Button size="sm" variant="secondary" onClick={() => onOpenCollection?.(c)}>
                  <ArrowSquareOut className="w-3.5 h-3.5" />
                  Open
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            icon={Stack}
            title="No collections yet"
            hint="Save a group of websites to see it here."
            action={
              <Button onClick={() => onNavigate?.('sessions')}>
                <Stack className="w-4 h-4" />
                Create a collection
              </Button>
            }
          />
        )}
      </Card>
    </div>
  );
}