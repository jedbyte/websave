import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Cookie,
  FolderOpen,
  Heart,
  ClockCounterClockwise,
  Key,
  Stack,
  SquaresFour,
  Plus,
  Gear,
  ShareNetwork,
  CreditCard
} from '@phosphor-icons/react';
import { useToast } from './components/ui/Toast';
import useProfiles from './hooks/useProfiles';
import { readCookieCapture, clearCookieHash } from './lib/cookieBookmarklet';
import { savePending } from './lib/pendingCookies';
import {
  addLinksToDaily,
  addTabsToSession,
  clearAllData,
  createAutosaveSnapshot,
  createBackup,
  deleteSession,
  getAllBackups,
  getAllSessions,
  probeApi,
  removeTabFromSession,
  renameSession,
  saveSession,
  toggleTabLoved,
  updateSessionNotes,
  updateSessionTabs,
  updateTabNote
} from './db/sessionDb';
import useSidebarTint from './hooks/useSidebarTint';
import useScheduledBackups from './hooks/useScheduledBackups';
import { useSubscription } from './context/SubscriptionContext';
import { RECOVERY_LIMITS } from './lib/features';
import CredentialsView from './components/CredentialsView';
import PasswordsView from './components/PasswordsView';
import SessionsView from './components/SessionsView';
import SettingsView from './components/SettingsView';
import BillingView from './components/BillingView';
import WebFeaturesView from './components/WebFeaturesView';
import DashboardView from './components/DashboardView';
import CommandPalette from './components/CommandPalette';
import NewTabOverlay from './components/NewTabOverlay';
import SessionComposer from './components/SessionComposer';
import TutorialOverlay, { TUTORIAL_STORAGE_KEY } from './components/TutorialOverlay';
import Taskbar from './components/Taskbar';
import useTaskbarConfig from './hooks/useTaskbarConfig';

const NAV = [
  ['dashboard', 'Dashboard', SquaresFour],
  ['spaces', 'Spaces', FolderOpen],
  ['sessions', 'Collections', Stack],
  ['favorites', 'Favorites', Heart],
  ['recovery', 'Recovery', ClockCounterClockwise],
  ['backups', 'Backups & Share', ShareNetwork],
  ['passwords', 'Passwords', Key],
  ['cookies', 'Cookies & Groups', Cookie],
  ['settings', 'Settings', Gear]
];

const VALID_VIEWS = new Set(NAV.map(([id]) => id));

function normalizeView(view) {
  if (!view) return 'dashboard';
  if (view === 'sync') return 'backups';
  if (view === 'credentials') return 'cookies';
  if (view === 'overview') return 'dashboard';
  if (['all', 'searches', 'loved', 'autosaved', 'profiles'].includes(view)) return 'sessions';
  if (view === 'billing') return 'billing';
  return VALID_VIEWS.has(view) ? view : 'dashboard';
}

export default function App({ pinEnabled = false, onUpdatePin, onLogout }) {
  const toast = useToast();
  const { tint, setTint } = useSidebarTint();
  const taskbar = useTaskbarConfig();
  const profilesApi = useProfiles();
  const {
    profiles,
    proxies,
    defaultProfileId,
    addProfile,
    updateProfile,
    deleteProfile,
    addProxy,
    updateProxy,
    deleteProxy,
    getCookies,
    importCookies,
    clearCookies,
    addCookie,
    updateCookie,
    deleteCookie,
    getCookieGroups,
    addCookieGroup,
    updateCookieGroup,
    deleteCookieGroup,
    getSessionMeta,
    setSessionProfile
  } = profilesApi;

  const [active, setActive] = useState(() => normalizeView());
  const [activeProfileId, setActiveProfileId] = useState(
    () => localStorage.getItem('osm_active_profile') || defaultProfileId
  );
  const [sessions, setSessions] = useState([]);
  const [backups, setBackups] = useState([]);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [tutorialOpen, setTutorialOpen] = useState(
    () => localStorage.getItem(TUTORIAL_STORAGE_KEY) !== 'true'
  );
  const searchInputRef = useRef(null);

  // Subscription tier (hydrated + re-verified by SubscriptionProvider).
  const { subscription, isPro, setSubscription } = useSubscription();

  const refresh = useCallback(async () => {
    await probeApi();
    const [s, b] = await Promise.all([getAllSessions(), getAllBackups()]);
    setSessions(s);
    setBackups(b);
  }, []);

  useEffect(() => {
    refresh().catch((e) => toast('error', e.message));
  }, [refresh, toast]);

  // Pro: run scheduled local backups while the app is open.
  useScheduledBackups({ isPro, createBackup, refresh });

  // On open, securely mirror this device's local workspace to Firestore.
  // Best-effort and silent: failures never surface in the UI.
  useEffect(() => {
    // Keep Firebase out of the initial local-first app bundle. The optional
    // cloud sync module loads only after the workspace has opened.
    import('./lib/backgroundSync')
      .then(({ syncLocalDataOnOpen }) => syncLocalDataOnOpen())
      .catch(() => {});
  }, []);

  // Allow ProGate (and other deep links) to request navigation.
  useEffect(() => {
    const onNavigate = (e) => {
      const view = e?.detail;
      if (view) setActive(normalizeView(view));
    };
    window.addEventListener('websave:navigate', onNavigate);
    return () => window.removeEventListener('websave:navigate', onNavigate);
  }, []);

  // Capture cookies from the bookmarklet into a pending (review) state.
  useEffect(() => {
    const consume = () => {
      const capture = readCookieCapture(window.location.hash);
      if (!capture.cookies.length) return;
      savePending({
        id: `cap_${Date.now()}`,
        capturedAt: new Date().toISOString(),
        domain: capture.domain || '',
        cookies: capture.cookies
      });
      clearCookieHash();
      setActive('cookies');
      toast('success', `Captured ${capture.cookies.length} cookie(s). Review and save them.`);
    };
    consume();
    window.addEventListener('hashchange', consume);
    return () => window.removeEventListener('hashchange', consume);
  }, [toast]);

  useEffect(() => {
    if (!profiles.some((p) => p.id === activeProfileId)) {
      setActiveProfileId(defaultProfileId || profiles[0]?.id || '');
    }
    localStorage.setItem('osm_active_profile', activeProfileId);
  }, [activeProfileId, defaultProfileId, profiles]);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen(true);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        setComposerOpen(true);
        return;
      }
      if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const tag = (e.target?.tagName || '').toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable) {
          return;
        }
        e.preventDefault();
        if ((active === 'sessions' || active === 'favorites') && searchInputRef.current) {
          searchInputRef.current.focus();
        } else {
          setPaletteOpen(true);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active]);

  const scoped = useMemo(
    () =>
      sessions.filter(
        (s) =>
          s.type !== 'autosaved' &&
          (getSessionMeta(s.id)?.profileId || defaultProfileId) === activeProfileId
      ),
    [sessions, activeProfileId, defaultProfileId, getSessionMeta]
  );

  const profileSnapshots = useMemo(() => {
    const limits = isPro ? RECOVERY_LIMITS.PRO : RECOVERY_LIMITS.FREE;
    const cutoff = Date.now() - limits.windowDays * 24 * 60 * 60 * 1000;
    const list = sessions
      .filter(
        (s) =>
          s.type === 'autosaved' &&
          (getSessionMeta(s.id)?.profileId || defaultProfileId) === activeProfileId &&
          new Date(s.updatedAt || s.createdAt).getTime() >= cutoff
      )
      .sort(
        (a, b) =>
          new Date(b.updatedAt || b.createdAt).getTime() -
          new Date(a.updatedAt || a.createdAt).getTime()
      );
    return list.slice(0, limits.maxSnapshots);
  }, [sessions, activeProfileId, defaultProfileId, getSessionMeta, isPro]);

  const stats = useMemo(
    () => ({
      sessions: scoped.length,
      links: scoped.reduce((n, s) => n + (s.tabs || []).length, 0),
      favorites: scoped.reduce((n, s) => n + (s.tabs || []).filter((t) => t.loved).length, 0),
      snapshots: profileSnapshots.length
    }),
    [scoped, profileSnapshots]
  );

  const scopedFavoriteCount = useMemo(
    () => scoped.reduce((n, s) => n + (s.tabs || []).filter((t) => t.loved).length, 0),
    [scoped]
  );

  // Cross-space (unscoped) metrics for the Dashboard.
  const dashboard = useMemo(() => {
    const limits = isPro ? RECOVERY_LIMITS.PRO : RECOVERY_LIMITS.FREE;
    const cutoff = Date.now() - limits.windowDays * 24 * 60 * 60 * 1000;
    const collections = sessions.filter((s) => s.type !== 'autosaved' && s.type !== 'daily');
    const recovery = sessions
      .filter(
        (s) =>
          s.type === 'autosaved' &&
          new Date(s.updatedAt || s.createdAt).getTime() >= cutoff
      )
      .slice(0, limits.maxSnapshots);
    const recent = [...collections]
      .sort(
        (a, b) =>
          new Date(b.updatedAt || b.createdAt).getTime() -
          new Date(a.updatedAt || a.createdAt).getTime()
      )
      .slice(0, 6)
      .map((s) => ({
        id: s.id,
        name: s.name,
        linkCount: (s.tabs || []).length,
        updatedAt: s.updatedAt || s.createdAt,
        profileId: getSessionMeta(s.id)?.profileId || defaultProfileId
      }));
    return {
      spaces: profiles.length,
      collections: collections.length,
      links: sessions.reduce((n, s) => n + (s.tabs || []).length, 0),
      favorites: sessions.reduce((n, s) => n + (s.tabs || []).filter((t) => t.loved).length, 0),
      recovery: recovery.length,
      recent
    };
  }, [sessions, profiles, defaultProfileId, getSessionMeta, isPro]);

  const maybeAutoSaveChange = async () => {
    try {
      const prefs = JSON.parse(
        localStorage.getItem('websave_autosave_preferences') ||
          '{"trigger":"interval","tabChangePercent":25,"notify":false}'
      );
      if (!['tabs', 'both'].includes(prefs.trigger)) return;
      const count = Number(localStorage.getItem('websave_autosave_change_count') || 0) + 1;
      if (count < Math.max(1, Number(prefs.tabChangePercent) || 25)) {
        localStorage.setItem('websave_autosave_change_count', String(count));
        return;
      }
      const snap = await createAutosaveSnapshot('Automatic recovery snapshot');
      if (snap) localStorage.setItem('websave_autosave_change_count', '0');
    } catch {
      // Ignore background snapshot failures
    }
  };

  const composerSubmit = async ({ name, notes, target, profileId, favoriteAll, color, colorTone, tabs }) => {
    const targetProfileId = profileId || activeProfileId;
    const finalTabs = favoriteAll ? tabs.map((t) => ({ ...t, loved: true })) : tabs;

    if (target === 'daily') {
      await addLinksToDaily(finalTabs);
      toast('success', 'Added to today.');
    } else if (target === 'new') {
      const sessionName =
        name ||
        `Collection · ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
      const s = await saveSession({ name: sessionName, notes: notes || '', type: 'saved', color: color || null, colorTone: colorTone || null, tabs: finalTabs });
      if (s?.id) setSessionProfile(s.id, targetProfileId);
      if (targetProfileId && targetProfileId !== activeProfileId) {
        setActiveProfileId(targetProfileId);
      }
      toast('success', 'Collection created.');
    } else {
      await addTabsToSession(target, finalTabs);
      toast('success', 'Links added.');
    }
    await maybeAutoSaveChange();
    await refresh();
  };

  const deleteOne = async (id) => {
    await deleteSession(id);
    await maybeAutoSaveChange();
    await refresh();
    toast('success', 'Collection deleted.');
  };

  const deleteSnapshot = async (id) => {
    await deleteSession(id);
    await refresh();
    toast('success', 'Recovery snapshot deleted.');
  };

  const rename = async (id, name) => {
    await renameSession(id, name);
    await maybeAutoSaveChange();
    await refresh();
  };

  const updateNotes = async (id, notes) => {
    await updateSessionNotes(id, notes);
    await refresh();
  };

  const updateTabDescription = async (sid, tid, description) => {
    await updateTabNote(sid, tid, description);
    await refresh();
  };

  const love = async (sid, tid) => {
    await toggleTabLoved(sid, tid);
    await refresh();
  };

  const addTabs = async (id, tabs) => {
    await addTabsToSession(id, tabs);
    await maybeAutoSaveChange();
    await refresh();
    toast('success', 'Links added.');
  };

  const removeTab = async (id, tid) => {
    await removeTabFromSession(id, tid);
    await maybeAutoSaveChange();
    await refresh();
    toast('success', 'Link removed.');
  };

  const reorderTabs = async (id, tabs) => {
    await updateSessionTabs(id, tabs);
    await refresh();
  };

  const dedupeTabs = async (id, tabs) => {
    await updateSessionTabs(id, tabs);
    await maybeAutoSaveChange();
    await refresh();
    toast('success', 'Duplicate links removed.');
  };

  const copySessionLink = (session) => {
    navigator.clipboard.writeText(`${location.origin}/#${session.id}`);
    toast('success', 'Collection link copied.');
  };

  const restoreRecoveryAsSession = async (snapshot) => {
    const name = `${snapshot.name || 'Recovered collection'} (Restored)`;
    const s = await saveSession({
      name,
      type: 'saved',
      tabs: snapshot.tabs || []
    });
    if (s?.id) setSessionProfile(s.id, activeProfileId);
    await refresh();
    toast('success', 'Restored as a new saved collection.');
  };

  const recoverAllSnapshots = async () => {
    const limits = isPro ? RECOVERY_LIMITS.PRO : RECOVERY_LIMITS.FREE;
    const cutoff = Date.now() - limits.windowDays * 24 * 60 * 60 * 1000;
    const captured = sessions
      .filter(
        (s) =>
          s.type === 'autosaved' &&
          new Date(s.updatedAt || s.createdAt).getTime() >= cutoff
      )
      .slice(0, limits.maxSnapshots)
      .map((s) => ({
        name: s.name,
        tabs: s.tabs || [],
        profileId: getSessionMeta(s.id)?.profileId
      }));

    await clearAllData();
    for (const c of captured) {
      const s = await saveSession({
        name: c.name || 'Recovered collection',
        type: 'saved',
        tabs: c.tabs
      });
      if (s?.id && c.profileId) setSessionProfile(s.id, c.profileId);
    }
    await refresh();
    toast('success', 'Recovered all snapshots.');
    setActive('sessions');
  };

  const openCollection = (collection) => {
    const profileId = collection.profileId || getSessionMeta(collection.id)?.profileId;
    if (profileId) setActiveProfileId(profileId);
    setActive('sessions');
    setTimeout(() => {
      document.getElementById(collection.id)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  };

  const currentProfile = profiles.find((p) => p.id === activeProfileId);
  const sectionLabel = NAV.find(([id]) => id === active)?.[1] || '';

  const spaceCounts = useMemo(() => {
    const map = {};
    for (const s of sessions) {
      if (s.type === 'autosaved') continue;
      const pid = getSessionMeta(s.id)?.profileId || defaultProfileId;
      map[pid] = (map[pid] || 0) + 1;
    }
    return map;
  }, [sessions, defaultProfileId, getSessionMeta]);

  const counts = {
    sessions: scoped.length,
    favorites: scopedFavoriteCount,
    recovery: profileSnapshots.length
  };

  const sessionFilter =
    active === 'favorites' ? 'favorites' : active === 'recovery' ? 'recovery' : 'all';

  let content;
  if (active === 'spaces') {
    content = (
      <div className="ws-page space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div><h1 className="text-2xl font-semibold">Spaces</h1><p className="mt-1 text-sm text-slate-500">Create, switch, and manage your workspaces.</p></div>
          <button type="button" className="ws-button" onClick={() => { const name = window.prompt('Name your new Space'); if (name?.trim()) addProfile({ name }); }}>New Space</button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{profiles.map((p) => <div key={p.id} className="ws-card p-5"><div className="flex items-center justify-between gap-3"><button type="button" className="text-left font-semibold" onClick={() => { setActiveProfileId(p.id); setActive('sessions'); }}>{p.name}</button><span className="text-xs text-slate-500">{spaceCounts[p.id] || 0} collections</span></div><div className="mt-4 flex gap-2"><button type="button" className="text-sm" onClick={() => { const name = window.prompt('Rename Space', p.name); if (name?.trim()) updateProfile(p.id, { name: name.trim() }); }}>Rename</button><button type="button" className="text-sm text-red-600 disabled:opacity-40" disabled={profiles.length < 2} onClick={() => { if (window.confirm(`Delete “${p.name}”? Its collections will move to the default Space.`)) deleteProfile(p.id); }}>Delete</button></div></div>)}</div>
      </div>
    );
  } else if (active === 'dashboard') {
    content = (
      <DashboardView
        stats={dashboard}
        profiles={profiles}
        spaceCounts={spaceCounts}
        onNavigate={setActive}
        onSelectSpace={(pid) => {
          setActiveProfileId(pid);
          setActive('sessions');
        }}
        onNewCollection={() => setComposerOpen(true)}
        onOpenCollection={openCollection}
      />
    );
  } else if (active === 'sessions' || active === 'favorites' || active === 'recovery') {
    content = (
      <SessionsView
        profile={currentProfile}
        activeProfileId={activeProfileId}
        profiles={profiles}
        sessions={scoped}
        snapshots={profileSnapshots}
        stats={stats}
        initialFilter={sessionFilter}
        onNewCollection={() => setComposerOpen(true)}
        onDelete={deleteOne}
        onRename={rename}
        onUpdateNotes={updateNotes}
        onToggleLove={love}
        onAddTabs={addTabs}
        onRemoveTab={removeTab}
        onReorder={reorderTabs}
        onDedupe={dedupeTabs}
        onUpdateTabNote={updateTabDescription}
        onCopyLink={copySessionLink}
        onSetSessionProfile={setSessionProfile}
        onRestoreSnapshot={restoreRecoveryAsSession}
        onDeleteSnapshot={deleteSnapshot}
        onRecoverAll={recoverAllSnapshots}
        searchRef={searchInputRef}
        onShowToast={toast}
      />
    );
  } else if (active === 'cookies') {
    content = (
      <CredentialsView
        profiles={profiles}
        proxies={proxies}
        activeProfileId={activeProfileId}
        getCookies={getCookies}
        importCookies={importCookies}
        clearCookies={clearCookies}
        addCookie={addCookie}
        updateCookie={updateCookie}
        deleteCookie={deleteCookie}
        getCookieGroups={getCookieGroups}
        addCookieGroup={addCookieGroup}
        updateCookieGroup={updateCookieGroup}
        deleteCookieGroup={deleteCookieGroup}
        onAddProxy={addProxy}
        onUpdateProxy={updateProxy}
        onDeleteProxy={deleteProxy}
        onShowToast={toast}
      />
    );
  } else if (active === 'passwords') {
    content = (
      <PasswordsView
        profiles={profiles}
        activeProfileId={activeProfileId}
        onShowToast={toast}
      />
    );
  } else if (active === 'backups') {
    content = (
      <WebFeaturesView
        backups={backups}
        sessions={sessions}
        profiles={profiles}
        getSessionMeta={getSessionMeta}
        onReloadLocal={refresh}
        onRemoveTab={removeTab}
        onShowToast={toast}
      />
    );
  } else if (active === 'billing') {
    content = (
      <BillingView
        onBack={() => setActive('settings')}
        onShowToast={toast}
        subscription={subscription}
        onSubscriptionChange={setSubscription}
      />
    );
  } else {
    content = (
      <SettingsView
        onReload={refresh}
        pinEnabled={pinEnabled}
        onUpdatePin={onUpdatePin}
        onLogout={onLogout}
        onShowToast={toast}
        tint={tint}
        setTint={setTint}
        isHidden={taskbar.isHidden}
        onToggleHidden={taskbar.toggle}
        showAll={taskbar.showAll}
        onClearAll={async () => {
          await clearAllData();
          await refresh();
        }}
        onNavigate={setActive}
      />
    );
  }

  const actions = [
    ...NAV.map(([id, label, Icon]) => ({
      id,
      label: `Go to ${label}`,
      section: 'Navigate',
      icon: Icon,
      run: () => setActive(id)
    })),
    {
      id: 'new',
      label: 'New collection',
      section: 'Create',
      icon: Plus,
      run: () => setComposerOpen(true)
    },
    {
      id: 'share',
      label: 'Share collections',
      section: 'Create',
      icon: ShareNetwork,
      run: () => setActive('backups')
    },
    ...profiles.map((p) => ({
      id: `space_${p.id}`,
      label: `Switch to ${p.name}`,
      section: 'Spaces',
      icon: FolderOpen,
      run: () => {
        setActiveProfileId(p.id);
        setActive('sessions');
      }
    })),
    ...sessions
      .filter((s) => s.type !== 'autosaved')
      .map((s) => {
        const pid = getSessionMeta(s.id)?.profileId || defaultProfileId;
        const pName = profiles.find((p) => p.id === pid)?.name || 'Space';
        return {
          id: `col_${s.id}`,
          label: s.name,
          section: pName,
          icon: Stack,
          run: () => openCollection({ id: s.id, profileId: pid })
        };
      })
  ];

  return (
    <div className="app-shell">
      <Taskbar
        nav={NAV}
        active={active}
        setActive={setActive}
        profiles={profiles}
        activeProfileId={activeProfileId}
        setActiveProfileId={setActiveProfileId}
        spaceCounts={spaceCounts}
        counts={counts}
        onNewCollection={() => setComposerOpen(true)}
        onAddProfile={addProfile}
        onUpdateProfile={updateProfile}
        onDeleteProfile={deleteProfile}
        onOpenPalette={() => setPaletteOpen(true)}
        onStartTour={() => setTutorialOpen(true)}
        onLogout={onLogout}
        pinEnabled={pinEnabled}
        isHidden={taskbar.isHidden}
      />

      <main className="main-area">
        <div className="md:hidden sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-[var(--nb-ink)] bg-[#fafaf8]/95 dark:bg-slate-950/95 backdrop-blur-sm px-4 py-2.5">
          <div className="min-w-0 flex-1 text-center">
            <div className="truncate text-sm font-bold tracking-tight text-slate-950 dark:text-white">
              {currentProfile?.name || 'WebSave'}
            </div>
            <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">{sectionLabel}</div>
          </div>
          {!taskbar.isHidden('newCollection') && (
            <button
              type="button"
              onClick={() => setComposerOpen(true)}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-md border border-[var(--nb-ink)] bg-brand-600 px-3 text-xs font-bold text-white"
            >
              <Plus className="w-4 h-4" />
              New
            </button>
          )}
        </div>

        <div className="content">{content}</div>
        <div aria-hidden="true" className="h-24" />
      </main>

      {composerOpen && (
        <div
          className="fixed inset-0 z-[70] bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setComposerOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="New collection"
            className="w-full max-w-xl animate-zoom-in-95"
          >
            <SessionComposer
              sessions={scoped}
              profiles={profiles}
              activeProfileId={activeProfileId}
              onClose={() => setComposerOpen(false)}
              onSubmit={async (payload) => {
                await composerSubmit(payload);
                setComposerOpen(false);
                setActive('sessions');
              }}
            />
          </div>
        </div>
      )}

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} actions={actions} />
      <TutorialOverlay
        open={tutorialOpen}
        onClose={() => setTutorialOpen(false)}
        onNavigate={setActive}
      />
      <NewTabOverlay />
    </div>
  );
}
