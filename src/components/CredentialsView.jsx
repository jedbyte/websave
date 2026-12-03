import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Cookie,
  Plus,
  Trash,
  UploadSimple,
  DownloadSimple,
  Copy,
  X,
  ShieldCheck,
  BookmarkSimple,
  PencilSimple,
  Eye,
  EyeSlash,
  CaretDown,
  CaretRight,
  CaretUp,
  Check,
  ArrowCounterClockwise
} from '@phosphor-icons/react';
import PageHeader from './ui/PageHeader';
import Card from './ui/Card';
import Button from './ui/Button';
import IconButton from './ui/IconButton';
import Input from './ui/Input';
import Select from './ui/Select';
import Tabs from './ui/Tabs';
import ConfirmDialog from './ui/ConfirmDialog';
import { proxyLabel } from '../lib/profileStore';
import { buildCookieBookmarklet } from '../lib/cookieBookmarklet';
import { createCookieSet, cookieSetSummary } from '../lib/cookieSets';
import { loadPending, clearPending } from '../lib/pendingCookies';

const PROTOCOLS = ['http', 'https', 'socks4', 'socks5'];
const EMPTY_COOKIE = { name: '', value: '', domain: '', path: '/' };

const TONES = {
  red: 'bg-danger-50 text-danger-700 dark:bg-danger-950/50 dark:text-danger-300',
  amber: 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300',
  green: 'bg-success-50 text-success-700 dark:bg-success-950/50 dark:text-success-300',
  blue: 'bg-brand-50 text-brand-700 dark:bg-brand-950/50 dark:text-brand-300',
  gray: 'bg-gray-100 text-gray-600 dark:bg-slate-800 dark:text-slate-300'
};

function Pill({ tone = 'gray', children }) {
  return (
    <span
      className={`inline-flex items-center rounded border border-[var(--nb-ink)] px-1.5 py-0.5 text-[10px] font-semibold whitespace-nowrap ${
        TONES[tone] || TONES.gray
      }`}
    >
      {children}
    </span>
  );
}

function expiryInfo(expires) {
  if (expires == null || expires === '') return { label: 'Session', tone: 'gray' };
  const ms =
    typeof expires === 'number'
      ? expires < 1e12
        ? expires * 1000
        : expires
      : new Date(expires).getTime();
  if (!Number.isFinite(ms)) return { label: '—', tone: 'gray' };
  const diff = ms - Date.now();
  if (diff <= 0) return { label: 'Expired', tone: 'red' };
  const days = Math.floor(diff / 86400000);
  if (days >= 1)
    return { label: `Expires in ${days} day${days === 1 ? '' : 's'}`, tone: days <= 7 ? 'amber' : 'green' };
  const hours = Math.floor(diff / 3600000);
  if (hours >= 1) return { label: `Expires in ${hours} hour${hours === 1 ? '' : 's'}`, tone: 'amber' };
  const mins = Math.max(1, Math.floor(diff / 60000));
  return { label: `Expires in ${mins} min`, tone: 'amber' };
}

function ProfileChip({ name, color }) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--nb-ink)] bg-gray-50 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-gray-700 dark:text-white">
        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: color || '#0068fa' }} />
        {name}
      </span>
    );
  }

function ProxyEditor({ open, initial, onSave, onClose }) {
  const [name, setName] = useState(initial?.name || '');
  const [protocol, setProtocol] = useState(initial?.protocol || 'http');
  const [host, setHost] = useState(initial?.host || '');
  const [port, setPort] = useState(initial?.port || '');
  const [username, setUsername] = useState(initial?.username || '');
  const [password, setPassword] = useState(initial?.password || '');

  if (!open) return null;

  const submit = () => {
    if (!host.trim() || !port.toString().trim()) return;
    onSave({
      name: name.trim() || `${host}:${port}`,
      protocol,
      host: host.trim(),
      port: String(port).trim(),
      username,
      password
    });
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[60] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={initial ? 'Edit proxy' : 'New proxy'}
        className="nb-panel bg-white w-full max-w-md p-6 animate-nb-pop"
      >
        <div className="flex items-center justify-between mb-4">
           <h3 className="text-base font-semibold text-gray-900 dark:text-white">{initial ? 'Edit Proxy' : 'New Proxy'}</h3>
          <IconButton label="Close" onClick={onClose}>
            <X className="w-5 h-5" />
          </IconButton>
        </div>
        <div className="space-y-3">
          <Input label="Label" value={name} onChange={(e) => setName(e.target.value)} placeholder="US Residential" autoFocus />
          <div className="grid grid-cols-3 gap-3">
            <Select label="Protocol" value={protocol} onChange={(e) => setProtocol(e.target.value)}>
              {PROTOCOLS.map((p) => (
                <option key={p} value={p}>
                  {p.toUpperCase()}
                </option>
              ))}
            </Select>
            <Input label="Host" value={host} onChange={(e) => setHost(e.target.value)} placeholder="1.2.3.4" />
            <Input label="Port" value={port} onChange={(e) => setPort(e.target.value)} placeholder="8080" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Username (optional)" value={username} onChange={(e) => setUsername(e.target.value)} />
            <Input label="Password (optional)" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={!host.trim() || !port.toString().trim()}>
            {initial ? 'Save proxy' : 'Add proxy'}
          </Button>
        </div>
      </div>
    </div>,
    document.body
  );
}

const cellInput =
  'w-full rounded border border-[var(--nb-ink)] bg-white px-2 py-1 text-xs focus:outline-none focus:shadow-[0_0_0_3px_var(--nb-focus-color)]';

export default function CredentialsView({
  profiles,
  proxies,
  activeProfileId,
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
  onAddProxy,
  onUpdateProxy,
  onDeleteProxy,
  onShowToast
}) {
  const [proxyOpen, setProxyOpen] = useState(false);
  const [editingProxy, setEditingProxy] = useState(null);
  const [confirmProxy, setConfirmProxy] = useState(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [tab, setTab] = useState('cookies');
  const [addOpen, setAddOpen] = useState(false);

  const [draft, setDraft] = useState(EMPTY_COOKIE);
  const [pasteValue, setPasteValue] = useState('');
  const [cookieError, setCookieError] = useState('');
  const fileRef = useRef(null);

  const [editingIndex, setEditingIndex] = useState(null);
  const [editDraft, setEditDraft] = useState(EMPTY_COOKIE);
  const [revealed, setRevealed] = useState({});
  const [collapsed, setCollapsed] = useState({});

  const [newSetName, setNewSetName] = useState('');
  const [confirmSet, setConfirmSet] = useState(null);
  const [expandedGroups, setExpandedGroups] = useState({});
  const [groupRevealed, setGroupRevealed] = useState({});

  const [editingSet, setEditingSet] = useState(null);
  const [editSetName, setEditSetName] = useState('');
  const [editSetCookies, setEditSetCookies] = useState([]);
  const [editSetRevealed, setEditSetRevealed] = useState({});

  const [pending, setPending] = useState(loadPending);
  const [groupName, setGroupName] = useState(() => {
    const p = loadPending();
    return p?.domain || p?.cookies?.[0]?.domain || 'Captured cookies';
  });
  const [groupDomain, setGroupDomain] = useState(() => {
    const p = loadPending();
    return p?.domain || p?.cookies?.[0]?.domain || '';
  });
  const [pendingRevealed, setPendingRevealed] = useState({});

  const profile = profiles.find((p) => p.id === activeProfileId) || profiles[0];
  const cookies = useMemo(() => (profile ? getCookies(profile.id) : []), [profile, getCookies]);

  const profileSets = useMemo(
    () => (profile ? getCookieGroups(profile.id) : []),
    [profile, getCookieGroups]
  );

  const grouped = useMemo(() => {
    const map = new Map();
    cookies.forEach((cookie, index) => {
      const domain = cookie.domain || '(no domain)';
      if (!map.has(domain)) map.set(domain, []);
      map.get(domain).push({ cookie, index });
    });
    return [...map.entries()];
  }, [cookies]);

  const bookmarklet = useMemo(() => buildCookieBookmarklet(window.location.origin), []);

  useEffect(() => {
    setEditingIndex(null);
    setRevealed({});
    setCollapsed({});
    setExpandedGroups({});
    setGroupRevealed({});
  }, [activeProfileId]);

  const copy = async (text, message) => {
    try {
      await navigator.clipboard.writeText(text);
      onShowToast?.('success', message || 'Copied.');
    } catch {
      onShowToast?.('error', 'Unable to copy.');
    }
  };

  const handleAddCookie = (e) => {
    e.preventDefault();
    if (!profile) {
      setCookieError('No profile selected.');
      return;
    }
    const name = draft.name.trim();
    if (!name) {
      setCookieError('Enter a cookie name.');
      return;
    }
    if (!draft.value.trim()) {
      setCookieError('Enter the cookie value.');
      return;
    }
    setCookieError('');
    addCookie(profile.id, {
      ...draft,
      name,
      value: draft.value.trim(),
      domain: draft.domain.trim(),
      path: draft.path.trim() || '/',
      expires: null,
      httpOnly: false,
      secure: false,
      sameSite: 'Lax'
    });
    setDraft(EMPTY_COOKIE);
    onShowToast?.('success', `Saved "${name}" to ${profile.name}.`);
  };

  const startEdit = (index) => {
    setEditingIndex(index);
    setEditDraft({ ...cookies[index] });
  };

  const saveEdit = () => {
    if (!profile || editingIndex == null) return;
    if (!editDraft.name.trim()) {
      onShowToast?.('error', 'Cookie name cannot be empty.');
      return;
    }
    updateCookie(profile.id, editingIndex, {
      ...editDraft,
      name: editDraft.name.trim(),
      path: editDraft.path?.trim() || '/'
    });
    setEditingIndex(null);
    onShowToast?.('success', 'Cookie updated.');
  };

  const handleImportText = () => {
    if (!profile) return;
    try {
      const parsed = JSON.parse(pasteValue || '[]');
      const list = Array.isArray(parsed) ? parsed : parsed?.cookies;
      if (!Array.isArray(list)) throw new Error();
      const count = importCookies(profile.id, list);
      setPasteValue('');
      onShowToast?.('success', `Imported ${count} cookie(s).`);
    } catch {
      onShowToast?.('error', 'Paste a valid JSON array or { "cookies": [] } object.');
    }
  };

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !profile) return;
    try {
      const parsed = JSON.parse(await file.text());
      const list = Array.isArray(parsed) ? parsed : parsed?.cookies;
      const count = importCookies(profile.id, list);
      onShowToast?.('success', `Imported ${count} cookie(s).`);
    } catch {
      onShowToast?.('error', 'Invalid cookies JSON file.');
    } finally {
      e.target.value = '';
    }
  };

  const exportCookies = () => {
    if (!profile) return;
    const blob = new Blob([JSON.stringify({ profile: profile.name, cookies }, null, 2)], {
      type: 'application/json'
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cookies-${profile.name.replace(/\s+/g, '-').toLowerCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onShowToast?.('success', `Exported ${cookies.length} cookie(s).`);
  };

  const saveSet = () => {
    const name = newSetName.trim();
    if (!name) {
      onShowToast?.('error', 'Name the cookie group first.');
      return;
    }
    if (!cookies.length) {
      onShowToast?.('error', 'There are no cookies to save.');
      return;
    }
    const set = createCookieSet(name, cookies);
    if (profile) addCookieGroup(profile.id, set);
    setNewSetName('');
    onShowToast?.('success', `Saved "${set.name}".`);
  };

  const restoreSet = (set) => {
    if (!profile || !set) return;
    const count = importCookies(profile.id, set.cookies);
    onShowToast?.('success', `Restored ${count} cookie(s) from "${set.name}".`);
  };

  const saveGroup = () => {
    if (!pending || !profile || pending.cookies.length === 0) return;
    const domain = groupDomain.trim();
    const name = groupName.trim() || domain || 'Captured cookies';
    const staged = pending.cookies.map((c) => ({
      ...c,
      domain: domain || c.domain || ''
    }));
    importCookies(profile.id, staged);
    const set = createCookieSet(name, staged);
    addCookieGroup(profile.id, set);
    clearPending();
    setPending(null);
    setPendingRevealed({});
    setTab('cookies');
    onShowToast?.('success', `Saved group "${name}" with ${staged.length} cookie(s).`);
  };

  const discardPending = () => {
    clearPending();
    setPending(null);
    setPendingRevealed({});
  };

  const removeStaged = (index) => {
    setPending((prev) =>
      prev ? { ...prev, cookies: prev.cookies.filter((_, i) => i !== index) } : null
    );
  };

  const openEditSet = (set) => {
    setEditingSet(set);
    setEditSetName(set.name || '');
    setEditSetCookies((set.cookies || []).map((c) => ({ ...c })));
    setEditSetRevealed({});
  };

  const updateEditCookie = (index, patch) => {
    setEditSetCookies((prev) => prev.map((c, i) => (i === index ? { ...c, ...patch } : c)));
  };

  const removeEditCookie = (index) => {
    setEditSetCookies((prev) => prev.filter((_, i) => i !== index));
  };

  const addEditCookie = () => {
    setEditSetCookies((prev) => [
      ...prev,
      {
        name: '',
        value: '',
        domain: editSetCookies[0]?.domain || '',
        path: '/',
        expires: null,
        httpOnly: false,
        secure: false,
        sameSite: 'Lax'
      }
    ]);
  };

  const saveEditSet = () => {
    if (!editingSet) return;
    if (!editSetName.trim()) {
      onShowToast?.('error', 'Name the group first.');
      return;
    }
    const nextCookies = editSetCookies.filter((c) => c.name && c.name.trim());
    const updated = {
      ...editingSet,
      name: editSetName.trim(),
      cookies: nextCookies,
      domains: [...new Set(nextCookies.map((c) => c.domain || '(no domain)'))]
    };
    if (profile) updateCookieGroup(profile.id, editingSet.id, updated);
    setEditingSet(null);
    onShowToast?.('success', 'Cookie group updated.');
  };

  const saveProxy = (values) => {
    const port = Number(values.port);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      onShowToast?.('error', 'Port must be a number between 1 and 65535.');
      return;
    }
    if (editingProxy) onUpdateProxy(editingProxy.id, values);
    else onAddProxy(values);
    setProxyOpen(false);
    setEditingProxy(null);
    onShowToast?.('success', editingProxy ? 'Proxy updated.' : 'Proxy added.');
  };

  const toggleGroup = (id) =>
    setExpandedGroups((prev) => ({ ...prev, [id]: !prev[id] }));

  return (
    <div className="ws-page space-y-6 max-w-5xl">
      <PageHeader
        icon={ShieldCheck}
        title="Cookies & Groups"
        subtitle="Store proxy credentials and reusable cookies locally, capture them from any tab, and restore a session in one click."
      />

      <Tabs
        ariaLabel="Cookies and proxies sections"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'cookies', label: 'Cookies', icon: Cookie, count: cookies.length },
          { id: 'proxies', label: 'Proxies', icon: ShieldCheck, count: proxies.length }
        ]}
      />

      {tab === 'proxies' && (
        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-slate-500 dark:text-slate-400" />
              <h3 className="text-base font-semibold text-gray-900 dark:text-white">Proxies</h3>
            </div>
            <Button
              size="sm"
              onClick={() => {
                setEditingProxy(null);
                setProxyOpen(true);
              }}
            >
              <Plus className="w-3.5 h-3.5" />
              Add proxy
            </Button>
          </div>
          <p className="text-xs text-gray-600">
            Proxies are stored globally on this device. Copy an endpoint into the browser or network
            configuration that should use it.
          </p>

          {proxies.length === 0 ? (
            <p className="text-sm text-gray-500">No saved proxies yet. Add one with its credentials.</p>
          ) : (
            <ul className="divide-y divide-[color-mix(in_srgb,var(--nb-ink)_18%,transparent)]">
              {proxies.map((p) => (
                <li key={p.id} className="px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                     <p className="text-sm font-medium text-gray-900 dark:text-white truncate">{p.name}</p>
                    <p className="text-xs text-gray-500">
                      {proxyLabel(p)}
                      {p.username ? ` · user: ${p.username}` : ''}
                      {p.password ? ' · password saved' : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => copy(`${p.protocol}://${p.host}:${p.port}`, 'Proxy address copied.')}
                    >
                      <Copy className="w-3.5 h-3.5" />
                      Copy address
                    </Button>
                    {p.password && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => copy(p.password, 'Proxy password copied.')}
                      >
                        Copy password
                      </Button>
                    )}
                    <IconButton
                      label="Edit proxy"
                      onClick={() => {
                        setEditingProxy(p);
                        setProxyOpen(true);
                      }}
                    >
                      <PencilSimple className="w-4 h-4" />
                    </IconButton>
                    <IconButton label="Delete proxy" variant="danger" onClick={() => setConfirmProxy(p)}>
                      <Trash className="w-4 h-4" />
                    </IconButton>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {tab === 'cookies' && (
        <Card className="p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
            <div className="flex items-center gap-2 min-w-0">
              <Cookie className="w-5 h-5 text-slate-500 dark:text-slate-400" />
              <h3 className="text-base font-semibold text-gray-900 dark:text-white">Cookies</h3>
              {profile && <ProfileChip name={profile.name} color={profile.color} />}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-gray-500">{profileSets.length} group{profileSets.length === 1 ? '' : 's'}</span>
              <Button size="sm" variant="secondary" onClick={() => setAddOpen(true)}>
                <Plus className="w-3.5 h-3.5" />
                Add cookie
              </Button>
            </div>
          </div>

          {/* Pending capture review */}
          {pending && pending.cookies.length > 0 && (
            <div className="rounded-lg border border-[var(--nb-ink)] bg-amber-50/60 p-3.5 space-y-3 shadow-nb-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-gray-900 dark:text-white">
                  <BookmarkSimple className="w-4 h-4 text-amber-600" />
                  Review captured cookies ({pending.cookies.length})
                </div>
                <Button size="sm" variant="ghost" onClick={discardPending}>
                  Discard
                </Button>
              </div>
              <p className="text-xs text-gray-600">
                Captured from {pending.domain || 'the current tab'}. Review the cookies below, set the
                site domain and a group name, then save them as one group for that site.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label="Group name"
                  hint="A name for this site's cookie group."
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  placeholder="Work Account"
                />
                <Input
                  label="Site domain"
                  hint="Applied to every cookie in this group."
                  value={groupDomain}
                  onChange={(e) => setGroupDomain(e.target.value)}
                  placeholder="example.com"
                />
              </div>

              <div className="overflow-x-auto border border-[var(--nb-ink)] rounded-lg bg-white dark:bg-slate-900">
                <table className="w-full text-xs min-w-[640px]">
                  <thead className="bg-gray-50 text-gray-500">
                    <tr>
                      <th className="text-left px-3 py-2 font-semibold">Name</th>
                      <th className="text-left px-3 py-2 font-semibold">Value</th>
                      <th className="text-left px-3 py-2 font-semibold">Domain</th>
                      <th className="text-left px-3 py-2 font-semibold">Path</th>
                      <th className="text-left px-3 py-2 font-semibold">Expiration</th>
                      <th className="text-left px-3 py-2 font-semibold">Security</th>
                      <th className="px-3 py-2" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {pending.cookies.map((c, index) => {
                      const exp = expiryInfo(c.expires);
                      return (
                        <tr key={`${c.name}-${index}`}>
                                       <td className="px-3 py-2 font-medium text-gray-900 dark:text-white truncate max-w-[140px]">{c.name}</td>
                          <td className="px-3 py-2">
                            <span className="flex items-center gap-1">
                              <span className="font-mono text-gray-600 truncate block max-w-[160px]">
                                {pendingRevealed[index] ? c.value : '••••••••'}
                              </span>
                              <IconButton
                                label={pendingRevealed[index] ? 'Hide value' : 'Reveal value'}
                                size="sm"
                                onClick={() =>
                                  setPendingRevealed((prev) => ({ ...prev, [index]: !prev[index] }))
                                }
                              >
                                {pendingRevealed[index] ? (
                                  <EyeSlash className="w-3.5 h-3.5" />
                                ) : (
                                  <Eye className="w-3.5 h-3.5" />
                                )}
                              </IconButton>
                            </span>
                          </td>
                          <td className="px-3 py-2 text-gray-500 truncate max-w-[140px]">
                            {c.domain || groupDomain || '—'}
                          </td>
                          <td className="px-3 py-2 text-gray-500">{c.path || '/'}</td>
                          <td className="px-3 py-2">
                            <Pill tone={exp.tone}>{exp.label}</Pill>
                          </td>
                          <td className="px-3 py-2">
                            <div className="flex flex-wrap gap-1">
                              {c.httpOnly && <Pill tone="blue">HttpOnly</Pill>}
                              {c.secure && <Pill tone="green">Secure</Pill>}
                              {c.sameSite && <Pill tone="gray">SameSite={c.sameSite}</Pill>}
                            </div>
                          </td>
                          <td className="px-3 py-2">
                            <IconButton
                              label="Remove from capture"
                              size="sm"
                              variant="danger"
                              onClick={() => removeStaged(index)}
                            >
                              <X className="w-3.5 h-3.5" />
                            </IconButton>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end gap-2">
                <Button variant="secondary" onClick={discardPending}>
                  Discard
                </Button>
                <Button onClick={saveGroup} disabled={!profile || pending.cookies.length === 0}>
                  <Check className="w-4 h-4" />
                  Save group
                </Button>
              </div>
            </div>
          )}

          {/* All groups */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-semibold text-gray-900 dark:text-white">Cookie groups</h4>
              <div className="flex flex-col sm:flex-row gap-2">
                <Input
                  value={newSetName}
                  onChange={(e) => setNewSetName(e.target.value)}
                  placeholder="Save current cookies as…"
                  className="w-56"
                />
                <Button size="sm" onClick={saveSet} disabled={!newSetName.trim() || cookies.length === 0}>
                  <Plus className="w-3.5 h-3.5" />
                  Save current as group
                </Button>
              </div>
            </div>

            {profileSets.length === 0 ? (
              <p className="text-sm text-gray-500">No cookie groups yet for this profile.</p>
            ) : (
              <div className="space-y-2">
                {profileSets.map((set) => {
                  const isOpen = Boolean(expandedGroups[set.id]);
                  const setCookies = set.cookies || [];
                  return (
                    <div key={set.id} className="border border-[var(--nb-ink)] rounded-lg overflow-hidden shadow-nb-xs">
                      <div className="flex items-center justify-between gap-2 px-3 py-2.5 bg-gray-50 dark:bg-slate-800">
                        <button
                          type="button"
                          onClick={() => toggleGroup(set.id)}
                          className="flex items-center gap-2 min-w-0 flex-1 text-left"
                        >
                          {isOpen ? (
                            <CaretDown className="w-4 h-4 text-gray-400 shrink-0" />
                          ) : (
                            <CaretRight className="w-4 h-4 text-gray-400 shrink-0" />
                          )}
                          <span className="min-w-0">
                            <span className="flex items-center gap-1.5">
                               <span className="text-sm font-medium text-gray-900 dark:text-white truncate">{set.name}</span>
                              {profile && <ProfileChip name={profile.name} color={profile.color} />}
                            </span>
                            <span className="block text-[11px] text-gray-500">{cookieSetSummary(set)}</span>
                          </span>
                        </button>
                        <div className="flex items-center gap-1 shrink-0">
                          <IconButton
                            label="Copy group cookies as JSON"
                            size="sm"
                            onClick={() => copy(JSON.stringify(setCookies, null, 2), 'Group cookies copied.')}
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </IconButton>
                          <Button size="sm" variant="secondary" onClick={() => restoreSet(set)}>
                            <ArrowCounterClockwise className="w-3.5 h-3.5" />
                            Restore
                          </Button>
                          <IconButton label="Edit cookie group" size="sm" onClick={() => openEditSet(set)}>
                            <PencilSimple className="w-4 h-4" />
                          </IconButton>
                          <IconButton
                            label="Delete cookie group"
                            size="sm"
                            variant="danger"
                            onClick={() => setConfirmSet(set)}
                          >
                            <Trash className="w-4 h-4" />
                          </IconButton>
                        </div>
                      </div>

                      {isOpen && (
                        <div className="overflow-x-auto">
                          {setCookies.length === 0 ? (
                            <p className="px-3 py-3 text-xs text-gray-500">This group has no cookies.</p>
                          ) : (
                            <table className="w-full text-xs min-w-[560px]">
                              <thead className="bg-white text-gray-500">
                                <tr>
                                  <th className="text-left px-3 py-2 font-semibold">Name</th>
                                  <th className="text-left px-3 py-2 font-semibold">Value</th>
                                  <th className="text-left px-3 py-2 font-semibold">Domain</th>
                                  <th className="text-left px-3 py-2 font-semibold">Path</th>
                                  <th className="px-3 py-2" />
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-gray-100">
                                {setCookies.map((c, index) => {
                                  const key = `${set.id}:${index}`;
                                  const show = groupRevealed[key];
                                  return (
                                    <tr key={key}>
                                      <td className="px-3 py-2 font-medium text-gray-900 dark:text-white truncate max-w-[140px]">{c.name}</td>
                                      <td className="px-3 py-2">
                                        <span className="flex items-center gap-1">
                                          <span className="font-mono text-gray-600 truncate block max-w-[180px]">
                                            {show ? c.value : '••••••••'}
                                          </span>
                                          <IconButton
                                            label={show ? 'Hide value' : 'Reveal value'}
                                            size="sm"
                                            onClick={() =>
                                              setGroupRevealed((prev) => ({ ...prev, [key]: !prev[key] }))
                                            }
                                          >
                                            {show ? <EyeSlash className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                          </IconButton>
                                          <IconButton
                                            label="Copy cookie name"
                                            size="sm"
                                            onClick={() => copy(c.name, 'Cookie name copied.')}
                                          >
                                            <Copy className="w-3.5 h-3.5" />
                                          </IconButton>
                                          <IconButton
                                            label="Copy cookie value"
                                            size="sm"
                                            onClick={() => copy(c.value, 'Cookie value copied.')}
                                          >
                                            <Copy className="w-3.5 h-3.5" />
                                          </IconButton>
                                        </span>
                                      </td>
                                      <td className="px-3 py-2 text-gray-500 truncate max-w-[140px]">{c.domain || '—'}</td>
                                      <td className="px-3 py-2 text-gray-500">{c.path || '/'}</td>
                                      <td className="px-3 py-2">
                                        <IconButton
                                          label="Copy as name=value"
                                          size="sm"
                                          onClick={() => copy(`${c.name}=${c.value}`, 'Cookie copied.')}
                                        >
                                          <Copy className="w-3.5 h-3.5" />
                                        </IconButton>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Current cookies grouped by domain */}
          <div className="space-y-2">
             <h4 className="text-sm font-semibold text-gray-900 dark:text-white">Current cookies</h4>
            {cookies.length === 0 ? (
              <p className="text-sm text-gray-500">No cookies stored for this profile yet.</p>
            ) : (
              <div className="space-y-2">
                {grouped.map(([domain, entries]) => {
                  const isCollapsed = collapsed[domain];
                  return (
                    <div key={domain} className="border border-[var(--nb-ink)] rounded-lg overflow-hidden">
                      <button
                        type="button"
                        onClick={() => setCollapsed((prev) => ({ ...prev, [domain]: !prev[domain] }))}
                        className="w-full flex items-center justify-between px-3 py-2 bg-gray-50 dark:bg-slate-800 hover:bg-gray-100 dark:hover:bg-slate-700"
                      >
                        <span className="flex items-center gap-2 text-xs font-semibold text-gray-700 min-w-0">
                          {isCollapsed ? (
                            <CaretRight className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                          ) : (
                            <CaretDown className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                          )}
                          <span className="truncate">{domain}</span>
                          <span className="text-gray-400 font-normal">({entries.length})</span>
                        </span>
                        {!isCollapsed && <span className="text-[10px] text-gray-400">click to collapse</span>}
                      </button>

                      {!isCollapsed && (
                        <div className="overflow-x-auto">
                          <table className="w-full text-xs min-w-[760px]">
                            <thead className="bg-white text-gray-500">
                              <tr>
                                <th className="text-left px-3 py-2 font-semibold">Name</th>
                                <th className="text-left px-3 py-2 font-semibold">Value</th>
                                <th className="text-left px-3 py-2 font-semibold">Domain</th>
                                <th className="text-left px-3 py-2 font-semibold">Path</th>
                                <th className="text-left px-3 py-2 font-semibold">Expiration</th>
                                <th className="text-left px-3 py-2 font-semibold">Security</th>
                                <th className="px-3 py-2" />
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                              {entries.map(({ cookie: c, index }) => {
                                const exp = expiryInfo(c.expires);
                                const isEditing = editingIndex === index;
                                return (
                                  <tr key={`${c.name}-${index}`} className={isEditing ? 'bg-brand-50/40' : ''}>
                                    <td className="px-3 py-2">
                                      {isEditing ? (
                                        <input
                                          className={cellInput}
                                          value={editDraft.name}
                                          onChange={(e) => setEditDraft({ ...editDraft, name: e.target.value })}
                                        />
                                      ) : (
                                         <span className="font-medium text-gray-900 dark:text-white truncate block max-w-[140px]">{c.name}</span>
                                      )}
                                    </td>
                                    <td className="px-3 py-2">
                                      {isEditing ? (
                                        <input
                                          className={cellInput}
                                          value={editDraft.value}
                                          onChange={(e) => setEditDraft({ ...editDraft, value: e.target.value })}
                                        />
                                      ) : (
                                        <span className="flex items-center gap-1">
                                          <span className="font-mono text-gray-600 truncate block max-w-[160px]">
                                            {revealed[index] ? c.value : '••••••••'}
                                          </span>
                                          <IconButton
                                            label={revealed[index] ? 'Hide value' : 'Reveal value'}
                                            size="sm"
                                            onClick={() =>
                                              setRevealed((prev) => ({ ...prev, [index]: !prev[index] }))
                                            }
                                          >
                                            {revealed[index] ? <EyeSlash className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                          </IconButton>
                                        </span>
                                      )}
                                    </td>
                                    <td className="px-3 py-2">
                                      {isEditing ? (
                                        <input
                                          className={cellInput}
                                          value={editDraft.domain}
                                          onChange={(e) => setEditDraft({ ...editDraft, domain: e.target.value })}
                                        />
                                      ) : (
                                        <span className="text-gray-500 truncate block max-w-[140px]">{c.domain || '—'}</span>
                                      )}
                                    </td>
                                    <td className="px-3 py-2">
                                      {isEditing ? (
                                        <input
                                          className={cellInput}
                                          value={editDraft.path}
                                          onChange={(e) => setEditDraft({ ...editDraft, path: e.target.value })}
                                        />
                                      ) : (
                                        <span className="text-gray-500">{c.path || '/'}</span>
                                      )}
                                    </td>
                                    <td className="px-3 py-2">
                                      <Pill tone={exp.tone}>{exp.label}</Pill>
                                    </td>
                                    <td className="px-3 py-2">
                                      <div className="flex flex-wrap gap-1">
                                        {c.httpOnly && <Pill tone="blue">HttpOnly</Pill>}
                                        {c.secure && <Pill tone="green">Secure</Pill>}
                                        {c.sameSite && <Pill tone="gray">SameSite={c.sameSite}</Pill>}
                                        {!c.httpOnly && !c.secure && !c.sameSite && <span className="text-gray-400">—</span>}
                                      </div>
                                    </td>
                                    <td className="px-3 py-2">
                                      <div className="flex items-center justify-end gap-1">
                                        {isEditing ? (
                                          <>
                                            <IconButton label="Save changes" size="sm" onClick={saveEdit}>
                                              <Check className="w-4 h-4 text-success-600" />
                                            </IconButton>
                                            <IconButton label="Cancel" size="sm" onClick={() => setEditingIndex(null)}>
                                              <X className="w-4 h-4" />
                                            </IconButton>
                                          </>
                                        ) : (
                                          <>
                                            <IconButton label="Edit cookie" size="sm" onClick={() => startEdit(index)}>
                                              <PencilSimple className="w-3.5 h-3.5" />
                                            </IconButton>
                                            <IconButton
                                              label="Copy value"
                                              size="sm"
                                              onClick={() => copy(c.value, 'Cookie value copied.')}
                                            >
                                              <Copy className="w-3.5 h-3.5" />
                                            </IconButton>
                                            <IconButton
                                              label="Delete cookie"
                                              size="sm"
                                              variant="danger"
                                              onClick={() => {
                                                deleteCookie(profile.id, index);
                                                onShowToast?.('success', 'Cookie deleted.');
                                              }}
                                            >
                                              <Trash className="w-3.5 h-3.5" />
                                            </IconButton>
                                          </>
                                        )}
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Add cookie */}
          <div className="rounded-lg border border-[var(--nb-ink)] bg-gray-50/60 dark:bg-slate-800/60 p-3.5 space-y-3">
            <div className="flex items-start gap-2 text-xs text-gray-600 dark:text-slate-400">
              <Cookie className="w-4 h-4 text-slate-500 dark:text-slate-400 mt-0.5 shrink-0" />
              <p>
                Cookies are saved in this browser under the active profile
                {profile ? ` “${profile.name}”` : ''}. They are never sent anywhere and are included in
                encrypted backup files.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setAddOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-600 hover:text-brand-700"
            >
              {addOpen ? <CaretUp className="w-3.5 h-3.5" /> : <CaretDown className="w-3.5 h-3.5" />}
              {addOpen ? 'Hide add cookie form' : 'Add a cookie manually'}
            </button>

            {addOpen && (
              <>
                <form onSubmit={handleAddCookie} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Input
                    label="Name"
                    hint="Cookie name, e.g. session or token."
                    value={draft.name}
                    onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                    placeholder="session"
                  />
                  <Input
                    label="Value"
                    hint="The cookie value copied from the site."
                    value={draft.value}
                    onChange={(e) => setDraft({ ...draft, value: e.target.value })}
                    placeholder="abc123"
                  />
                  <Input
                    label="Domain"
                    hint="Domain that set it, e.g. .example.com. Blank = current site."
                    value={draft.domain}
                    onChange={(e) => setDraft({ ...draft, domain: e.target.value })}
                    placeholder=".example.com"
                  />
                  <Input
                    label="Path"
                    hint="Path scope. Usually /."
                    value={draft.path}
                    onChange={(e) => setDraft({ ...draft, path: e.target.value })}
                    placeholder="/"
                  />

                  {cookieError && <p className="sm:col-span-2 text-xs text-danger-600">{cookieError}</p>}

                  <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[11px] text-gray-500">
                      Saving again with the same name, domain, and path updates the existing cookie.
                    </p>
                    <Button type="submit" size="sm" disabled={!draft.name.trim()}>
                      <Plus className="w-3.5 h-3.5" />
                      Save cookie
                    </Button>
                  </div>
                </form>

                {draft.name.trim() && (
                  <p className="text-[11px] text-gray-500">
                    Preview: <span className="font-medium text-gray-700">{draft.name.trim()}</span>
                    {draft.domain.trim() ? ` @ ${draft.domain.trim()}` : ''}
                    {draft.path.trim() || '/'} → saved to {profile?.name || 'active profile'}.
                  </p>
                )}
              </>
            )}
          </div>

          {/* Bookmarklet capture */}
          <div className="rounded-lg border border-[var(--nb-ink)] bg-brand-50/50 p-3.5 space-y-2">
            <div className="flex items-center gap-2 text-sm font-medium text-gray-900 dark:text-white">
              <BookmarkSimple className="w-4 h-4 text-slate-500 dark:text-slate-400" />
              Capture cookies from the current tab
            </div>
            <p className="text-xs text-gray-600">
              Drag this button to your browser&apos;s bookmarks bar, then click it on any page to
              re-establish that tab&apos;s session here. It opens WebSave and imports the page&apos;s
              cookies into the active profile. Only non-HttpOnly cookies are visible to a bookmarklet.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={bookmarklet}
                draggable
                onClick={(e) => e.preventDefault()}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--nb-ink)] bg-brand-600 px-3 py-2 text-xs font-bold text-white cursor-grab active:cursor-grabbing"
              >
                <BookmarkSimple className="w-3.5 h-3.5" />
                Capture cookies
              </a>
              <Button size="sm" variant="secondary" onClick={() => copy(bookmarklet, 'Bookmarklet copied.')}>
                <Copy className="w-3.5 h-3.5" />
                Copy bookmarklet
              </Button>
            </div>
          </div>

          {/* Import / export / clear */}
          <div className="space-y-2">
            <p className="text-[11px] text-gray-500">
              Imported cookies are saved to the active profile
              {profile ? ` “${profile.name}”` : ''} in this browser. Cookies with the same name, domain,
              and path are updated instead of duplicated.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="secondary" onClick={() => fileRef.current?.click()}>
                <UploadSimple className="w-3.5 h-3.5" />
                Import JSON
              </Button>
              <Button size="sm" variant="secondary" onClick={exportCookies}>
                <DownloadSimple className="w-3.5 h-3.5" />
                Export JSON
              </Button>
              {cookies.length > 0 && (
                <Button size="sm" variant="danger" onClick={() => setConfirmClear(true)}>
                  <Trash className="w-3.5 h-3.5" />
                  Clear all
                </Button>
              )}
              <input ref={fileRef} type="file" accept=".json,application/json" onChange={handleFile} className="hidden" />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-medium text-gray-700">Paste cookie JSON</label>
            <p className="text-[11px] text-gray-500">
              Paste a JSON array or {'{ "cookies": [] }'} object. Values are saved to the active profile
              in this browser.
            </p>
            <textarea
              value={pasteValue}
              onChange={(e) => setPasteValue(e.target.value)}
              placeholder={'[{"name":"session","value":"abc","domain":".example.com","path":"/"}]'}
              className="w-full min-h-[90px] rounded-lg border border-[var(--nb-ink)] bg-white dark:bg-slate-900 p-3 font-mono text-xs focus:outline-none focus:shadow-[0_0_0_3px_var(--nb-focus-color)]"
              spellCheck="false"
            />
            <div className="flex justify-end">
              <Button size="sm" variant="secondary" onClick={handleImportText} disabled={!pasteValue.trim()}>
                Import pasted cookies
              </Button>
            </div>
          </div>
        </Card>
      )}

      {editingSet && createPortal(
        <div
          className="fixed inset-0 z-[60] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingSet(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Edit cookie group"
            className="nb-panel bg-white w-full max-w-3xl p-6 max-h-[90vh] overflow-y-auto animate-nb-pop"
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold text-gray-900 dark:text-white">Edit cookie group</h3>
              <IconButton label="Close" onClick={() => setEditingSet(null)}>
                <X className="w-5 h-5" />
              </IconButton>
            </div>

            <div className="space-y-3">
              <Input
                label="Group name"
                value={editSetName}
                onChange={(e) => setEditSetName(e.target.value)}
                placeholder="Work Account"
              />

              <div className="overflow-x-auto border border-[var(--nb-ink)] rounded-lg bg-white dark:bg-slate-900">
                <table className="w-full text-xs min-w-[640px]">
                  <thead className="bg-gray-50 text-gray-500">
                    <tr>
                      <th className="text-left px-3 py-2 font-semibold">Name</th>
                      <th className="text-left px-3 py-2 font-semibold">Value</th>
                      <th className="text-left px-3 py-2 font-semibold">Domain</th>
                      <th className="text-left px-3 py-2 font-semibold">Path</th>
                      <th className="px-3 py-2" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {editSetCookies.map((c, index) => (
                      <tr key={`edit-${index}`}>
                        <td className="px-3 py-2">
                          <input
                            className={cellInput}
                            value={c.name}
                            onChange={(e) => updateEditCookie(index, { name: e.target.value })}
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            className={cellInput}
                            value={c.value}
                            onChange={(e) => updateEditCookie(index, { value: e.target.value })}
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            className={cellInput}
                            value={c.domain || ''}
                            onChange={(e) => updateEditCookie(index, { domain: e.target.value })}
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            className={cellInput}
                            value={c.path || '/'}
                            onChange={(e) => updateEditCookie(index, { path: e.target.value })}
                          />
                        </td>
                        <td className="px-3 py-2">
                          <IconButton
                            label="Remove cookie"
                            size="sm"
                            variant="danger"
                            onClick={() => removeEditCookie(index)}
                          >
                            <Trash className="w-3.5 h-3.5" />
                          </IconButton>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <Button size="sm" variant="secondary" onClick={addEditCookie}>
                  <Plus className="w-3.5 h-3.5" />
                  Add cookie
                </Button>
                <div className="flex gap-2">
                  <Button variant="secondary" onClick={() => setEditingSet(null)}>
                    Cancel
                  </Button>
                  <Button onClick={saveEditSet}>Save group</Button>
                </div>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      <ProxyEditor
        key={editingProxy?.id || 'new'}
        open={proxyOpen}
        initial={editingProxy}
        onSave={saveProxy}
        onClose={() => {
          setProxyOpen(false);
          setEditingProxy(null);
        }}
      />

      <ConfirmDialog
        isOpen={confirmProxy !== null}
        title="Delete proxy?"
        message="This proxy will be permanently removed from this device."
        confirmLabel="Delete"
        onConfirm={() => {
          const id = confirmProxy?.id;
          setConfirmProxy(null);
          if (id) {
            onDeleteProxy(id);
            onShowToast?.('success', 'Proxy deleted.');
          }
        }}
        onCancel={() => setConfirmProxy(null)}
      />

      <ConfirmDialog
        isOpen={confirmSet !== null}
        title="Delete cookie group?"
        message={confirmSet ? `"${confirmSet.name}" will be permanently removed.` : ''}
        confirmLabel="Delete"
        onConfirm={() => {
          const id = confirmSet?.id;
          setConfirmSet(null);
          if (id) {
            if (profile) deleteCookieGroup(profile.id, id);
            onShowToast?.('success', 'Cookie group deleted.');
          }
        }}
        onCancel={() => setConfirmSet(null)}
      />

      <ConfirmDialog
        isOpen={confirmClear}
        title="Clear cookies?"
        message={profile ? `All saved cookies for "${profile.name}" will be removed.` : ''}
        confirmLabel="Clear cookies"
        onConfirm={() => {
          setConfirmClear(false);
          if (profile) {
            clearCookies(profile.id);
            onShowToast?.('success', 'Cookies cleared.');
          }
        }}
        onCancel={() => setConfirmClear(false)}
      />
    </div>
  );
}