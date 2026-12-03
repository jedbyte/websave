import { useEffect, useRef } from 'react';
import { createBackup as defaultCreateBackup, getAllBackups, deleteBackup } from '../db/sessionDb';

export const SCHEDULED_BACKUPS_KEY = 'websave_scheduled_backups';
const LAST_RUN_KEY = 'websave_scheduled_backups_last';

export const DEFAULT_SCHEDULED_BACKUPS = {
  enabled: false,
  intervalHours: 24,
  maxVersions: 20
};

export function readScheduledBackupConfig() {
  try {
    const raw = localStorage.getItem(SCHEDULED_BACKUPS_KEY);
    if (!raw) return { ...DEFAULT_SCHEDULED_BACKUPS };
    const parsed = JSON.parse(raw);
    return {
      enabled: Boolean(parsed.enabled),
      intervalHours: Math.max(1, Number(parsed.intervalHours) || 24),
      maxVersions: Math.max(1, Number(parsed.maxVersions) || 20)
    };
  } catch {
    return { ...DEFAULT_SCHEDULED_BACKUPS };
  }
}

export function writeScheduledBackupConfig(patch) {
  const next = { ...readScheduledBackupConfig(), ...patch };
  try {
    localStorage.setItem(SCHEDULED_BACKUPS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage failures
  }
  return next;
}

// Pro-only: while the app is open, create a named local backup on the
// configured interval and keep at most `maxVersions` backups. A backup that
// was missed while the app was closed runs on the next open when due.
export default function useScheduledBackups({ isPro, createBackup, refresh }) {
  const busyRef = useRef(false);
  const createRef = useRef(createBackup || defaultCreateBackup);
  const refreshRef = useRef(refresh);
  createRef.current = createBackup || defaultCreateBackup;
  refreshRef.current = refresh;

  useEffect(() => {
    if (!isPro) return;
    let cancelled = false;

    const run = async () => {
      if (cancelled || busyRef.current) return;
      const cfg = readScheduledBackupConfig();
      if (!cfg.enabled) return;
      const last = Number(localStorage.getItem(LAST_RUN_KEY) || 0);
      const intervalMs = Math.max(1, cfg.intervalHours) * 60 * 60 * 1000;
      if (Date.now() - last < intervalMs) return;

      busyRef.current = true;
      try {
        const label = `Scheduled · ${new Date().toLocaleString()}`;
        await createRef.current(label);
        try {
          localStorage.setItem(LAST_RUN_KEY, String(Date.now()));
        } catch {
          // ignore
        }

        const all = await getAllBackups();
        const max = Math.max(1, cfg.maxVersions);
        if (Array.isArray(all) && all.length > max) {
          const sorted = [...all].sort(
            (a, b) => new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime()
          );
          const excess = sorted.slice(0, sorted.length - max);
          for (const b of excess) {
            try {
              await deleteBackup(b.id);
            } catch {
              // ignore individual trim failures
            }
          }
        }
        await refreshRef.current?.();
      } catch {
        // Scheduled backups are best-effort and silent.
      } finally {
        busyRef.current = false;
      }
    };

    run();
    const id = setInterval(run, 60 * 1000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [isPro]);
}