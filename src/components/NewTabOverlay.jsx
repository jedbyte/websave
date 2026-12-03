import React, { useEffect, useRef, useState } from 'react';
import { X, Link } from '@phosphor-icons/react';
import { NEW_TAB_EVENT } from '../lib/newTabBus';
import { getFaviconUrl } from '../db/sessionDb';
import { useEnv } from '../context/EnvContext';

const MAX_VISIBLE = 3;
const DISMISS_MS = 4200;

export default function NewTabOverlay() {
  const { env } = useEnv();
  const [items, setItems] = useState([]);
  const idRef = useRef(0);

  useEffect(() => {
    const onNewTab = (event) => {
      const detail = event.detail || {};
      const id = ++idRef.current;
      const item = {
        id,
        title: detail.title || detail.url || 'New tab',
        url: detail.url || '',
        favIconUrl: detail.favIconUrl || '',
        subtitle: detail.subtitle || detail.sessionName || 'Saved',
        mode: detail.mode || 'saved'
      };
      setItems((prev) => [...prev, item].slice(-MAX_VISIBLE));
      setTimeout(() => {
        setItems((prev) => prev.filter((t) => t.id !== id));
      }, DISMISS_MS);
    };
    window.addEventListener(NEW_TAB_EVENT, onNewTab);
    return () => window.removeEventListener(NEW_TAB_EVENT, onNewTab);
  }, []);

  if (items.length === 0) return null;

  return (
    <div className="fixed left-4 bottom-4 z-[75] flex flex-col gap-2 pointer-events-none">
      {items.map((item) => {
        const iconUrl = item.favIconUrl || getFaviconUrl(item.url, env.ENABLE_EXTERNAL_FAVICONS);
        return (
        <div
          key={item.id}
          role="status"
          className="pointer-events-auto w-72 bg-white/95 dark:bg-slate-900/95 backdrop-blur border border-[var(--nb-ink)] rounded-lg shadow-nb-md p-3 animate-nb-pop"
        >
          <div className="flex items-start gap-2.5">
            {iconUrl ? (
              <img
                src={iconUrl}
                alt=""
                className="w-5 h-5 rounded-sm shrink-0"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
            ) : null}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-gray-900 dark:text-white truncate">{item.title}</p>
              <p className="text-[11px] text-gray-500 dark:text-slate-400 truncate flex items-center gap-1">
                <Link className="w-3 h-3 text-brand-500 shrink-0" />
                <span className="truncate">{item.subtitle}</span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setItems((prev) => prev.filter((t) => t.id !== item.id))}
              className="text-gray-400 hover:text-gray-600 shrink-0"
              aria-label="Dismiss"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
        );
      })}
    </div>
  );
}