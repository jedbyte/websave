import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  loadStore,
  saveStore,
  uid,
  PROFILE_COLORS
} from '../lib/profileStore';
import { loadPasswords, migratePasswords, savePasswords } from '../lib/passwordStore';
import { migrateLegacyCookieSets } from '../lib/cookieSets';

export default function useProfiles() {
  const [store, setStore] = useState(loadStore);
  const storeRef = useRef(store);
  const migratedRef = useRef(false);

  useEffect(() => {
    storeRef.current = store;
    saveStore(store);
  }, [store]);

  const defaultProfileId = store.profiles[0]?.id || '';

  // Run one-time, idempotent migrations once a default profile exists.
  useEffect(() => {
    if (migratedRef.current || !defaultProfileId) return;
    migratedRef.current = true;

    migratePasswords(defaultProfileId);

    const legacySets = migrateLegacyCookieSets();
    if (legacySets.length > 0) {
      setStore((prev) => {
        const existing = prev.cookieGroups?.[defaultProfileId] || [];
        return {
          ...prev,
          cookieGroups: {
            ...prev.cookieGroups,
            [defaultProfileId]: [...legacySets, ...existing]
          }
        };
      });
    }
  }, [defaultProfileId]);

  const addProfile = useCallback((partial = {}) => {
    const id = uid('prof');
    setStore((prev) => ({
      ...prev,
      profiles: [
        ...prev.profiles,
        {
          id,
          name: partial.name?.trim() || `Profile ${prev.profiles.length + 1}`,
          color: partial.color || PROFILE_COLORS[prev.profiles.length % PROFILE_COLORS.length],
          folderId: partial.folderId || '',
          tags: Array.isArray(partial.tags) ? partial.tags : [],
          proxyId: partial.proxyId || '',
          createdAt: new Date().toISOString()
        }
      ]
    }));
    return id;
  }, []);

  const updateProfile = useCallback((id, patch) => {
    setStore((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) => (p.id === id ? { ...p, ...patch } : p))
    }));
  }, []);

  const deleteProfile = useCallback((id) => {
    const prev = storeRef.current;
    if (!prev || prev.profiles.length <= 1) return;
    const remaining = prev.profiles.filter((p) => p.id !== id);
    const fallbackId = remaining[0]?.id || '';
    const sessionMeta = { ...prev.sessionMeta };
    for (const key of Object.keys(sessionMeta)) {
      if (sessionMeta[key]?.profileId === id) {
        sessionMeta[key] = { ...sessionMeta[key], profileId: fallbackId };
      }
    }
    const cookies = { ...prev.cookies };
    delete cookies[id];
    const cookieGroups = { ...(prev.cookieGroups || {}) };
    delete cookieGroups[id];
    setStore({ ...prev, profiles: remaining, sessionMeta, cookies, cookieGroups });

    // Permanently remove passwords scoped to the deleted profile.
    try {
      const remainingPasswords = loadPasswords().filter((entry) => entry.profileId !== id);
      savePasswords(remainingPasswords);
    } catch {
      // Ignore storage failures
    }
  }, []);

  const addFolder = useCallback((name) => {
    const trimmed = String(name || '').trim();
    if (!trimmed) return '';
    const id = uid('fold');
    setStore((prev) => ({ ...prev, folders: [...prev.folders, { id, name: trimmed }] }));
    return id;
  }, []);

  const deleteFolder = useCallback((id) => {
    setStore((prev) => ({
      ...prev,
      folders: prev.folders.filter((f) => f.id !== id),
      profiles: prev.profiles.map((p) => (p.folderId === id ? { ...p, folderId: '' } : p))
    }));
  }, []);

  const addProxy = useCallback((partial = {}) => {
    const id = uid('prox');
    setStore((prev) => ({
      ...prev,
      proxies: [
        ...prev.proxies,
        {
          id,
          name: partial.name?.trim() || `${partial.host || 'proxy'}:${partial.port || ''}`,
          protocol: partial.protocol || 'http',
          host: partial.host || '',
          port: partial.port || '',
          username: partial.username || '',
          password: partial.password || '',
          createdAt: new Date().toISOString()
        }
      ]
    }));
    return id;
  }, []);

  const updateProxy = useCallback((id, patch) => {
    setStore((prev) => ({
      ...prev,
      proxies: prev.proxies.map((p) => (p.id === id ? { ...p, ...patch } : p))
    }));
  }, []);

  const deleteProxy = useCallback((id) => {
    setStore((prev) => ({
      ...prev,
      proxies: prev.proxies.filter((p) => p.id !== id),
      profiles: prev.profiles.map((p) => (p.proxyId === id ? { ...p, proxyId: '' } : p))
    }));
  }, []);

  const setSessionProfile = useCallback((sessionId, profileId) => {
    setStore((prev) => ({
      ...prev,
      sessionMeta: {
        ...prev.sessionMeta,
        [sessionId]: { ...(prev.sessionMeta[sessionId] || {}), profileId }
      }
    }));
  }, []);

  const toggleSessionTag = useCallback((sessionId, tag) => {
    const trimmed = String(tag || '').trim();
    if (!trimmed) return;
    setStore((prev) => {
      const current = prev.sessionMeta[sessionId] || { profileId: '' };
      const tags = current.tags || [];
      const nextTags = tags.includes(trimmed)
        ? tags.filter((t) => t !== trimmed)
        : [...tags, trimmed];
      return {
        ...prev,
        sessionMeta: { ...prev.sessionMeta, [sessionId]: { ...current, tags: nextTags } }
      };
    });
  }, []);

  const getSessionMeta = useCallback(
    (sessionId) => store.sessionMeta[sessionId] || { profileId: defaultProfileId, tags: [] },
    [store.sessionMeta, defaultProfileId]
  );

  const getCookies = useCallback((profileId) => store.cookies[profileId] || [], [store.cookies]);

  const importCookies = useCallback((profileId, cookies) => {
    if (!Array.isArray(cookies)) return 0;
    setStore((prev) => {
      const existing = prev.cookies[profileId] || [];
      const merged = [...existing];
      for (const c of cookies) {
        if (!c || c.name == null) continue;
        const next = {
          name: String(c.name),
          value: String(c.value ?? ''),
          domain: String(c.domain || ''),
          path: String(c.path || '/'),
          expires: c.expires ?? null,
          httpOnly: Boolean(c.httpOnly),
          secure: Boolean(c.secure),
          sameSite: c.sameSite || 'Lax'
        };
        const index = merged.findIndex(
          (x) =>
            x.name === next.name &&
            (x.domain || '') === next.domain &&
            (x.path || '/') === next.path
        );
        if (index >= 0) merged[index] = next;
        else merged.push(next);
      }
      return { ...prev, cookies: { ...prev.cookies, [profileId]: merged } };
    });
    return cookies.length;
  }, []);

  const clearCookies = useCallback((profileId) => {
    setStore((prev) => ({ ...prev, cookies: { ...prev.cookies, [profileId]: [] } }));
  }, []);

  const setCookies = useCallback((profileId, cookies) => {
    setStore((prev) => ({
      ...prev,
      cookies: { ...prev.cookies, [profileId]: Array.isArray(cookies) ? cookies : [] }
    }));
  }, []);

  const addCookie = useCallback((profileId, cookie) => {
    if (!cookie || cookie.name == null) return;
    const keyOf = (c) => `${c.name}\u0000${c.domain || ''}\u0000${c.path || '/'}`;
    setStore((prev) => {
      const list = [...(prev.cookies[profileId] || [])];
      const index = list.findIndex((c) => keyOf(c) === keyOf(cookie));
      if (index >= 0) list[index] = { ...list[index], ...cookie };
      else list.push(cookie);
      return { ...prev, cookies: { ...prev.cookies, [profileId]: list } };
    });
  }, []);

  const updateCookie = useCallback((profileId, index, cookie) => {
    setStore((prev) => {
      const list = [...(prev.cookies[profileId] || [])];
      if (index < 0 || index >= list.length) return prev;
      list[index] = { ...list[index], ...cookie };
      return { ...prev, cookies: { ...prev.cookies, [profileId]: list } };
    });
  }, []);

  const deleteCookie = useCallback((profileId, index) => {
    setStore((prev) => {
      const list = (prev.cookies[profileId] || []).filter((_, i) => i !== index);
      return { ...prev, cookies: { ...prev.cookies, [profileId]: list } };
    });
  }, []);

  const getCookieGroups = useCallback(
    (profileId) => store.cookieGroups?.[profileId] || [],
    [store.cookieGroups]
  );

  const addCookieGroup = useCallback((profileId, group) => {
    if (!group) return;
    setStore((prev) => ({
      ...prev,
      cookieGroups: {
        ...prev.cookieGroups,
        [profileId]: [group, ...(prev.cookieGroups?.[profileId] || [])]
      }
    }));
  }, []);

  const updateCookieGroup = useCallback((profileId, groupId, patch) => {
    setStore((prev) => ({
      ...prev,
      cookieGroups: {
        ...prev.cookieGroups,
        [profileId]: (prev.cookieGroups?.[profileId] || []).map((g) =>
          g.id === groupId ? { ...g, ...patch } : g
        )
      }
    }));
  }, []);

  const deleteCookieGroup = useCallback((profileId, groupId) => {
    setStore((prev) => ({
      ...prev,
      cookieGroups: {
        ...prev.cookieGroups,
        [profileId]: (prev.cookieGroups?.[profileId] || []).filter((g) => g.id !== groupId)
      }
    }));
  }, []);

  const replaceStore = useCallback((nextStore) => {
    if (!nextStore || !Array.isArray(nextStore.profiles) || nextStore.profiles.length === 0) return;
    setStore({
      version: 1,
      profiles: nextStore.profiles,
      folders: Array.isArray(nextStore.folders) ? nextStore.folders : [],
      proxies: Array.isArray(nextStore.proxies) ? nextStore.proxies : [],
      sessionMeta: nextStore.sessionMeta || {},
      cookies: nextStore.cookies || {},
      cookieGroups: nextStore.cookieGroups || {}
    });
  }, []);

  const allTags = useMemo(() => {
    const set = new Set();
    for (const p of store.profiles) for (const t of p.tags || []) set.add(t);
    for (const meta of Object.values(store.sessionMeta)) {
      for (const t of meta?.tags || []) set.add(t);
    }
    return [...set].sort();
  }, [store.profiles, store.sessionMeta]);

  return {
    store,
    profiles: store.profiles,
    folders: store.folders,
    proxies: store.proxies,
    defaultProfileId,
    allTags,
    addProfile,
    updateProfile,
    deleteProfile,
    addFolder,
    deleteFolder,
    addProxy,
    updateProxy,
    deleteProxy,
    setSessionProfile,
    toggleSessionTag,
    getSessionMeta,
    getCookies,
    importCookies,
    clearCookies,
    setCookies,
    addCookie,
    updateCookie,
    deleteCookie,
    getCookieGroups,
    addCookieGroup,
    updateCookieGroup,
    deleteCookieGroup,
    replaceStore
  };
}
