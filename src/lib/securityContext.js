function hashString(input) {
  let h = 0;
  for (let i = 0; i < input.length; i += 1) {
    h = (h << 5) - h + input.charCodeAt(i);
    h |= 0;
  }
  return Math.abs(h).toString(36);
}

async function fetchServerContext() {
  try {
    const res = await fetch('/api/security/context');
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

function canvasFingerprint() {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 220;
    canvas.height = 40;
    const ctx = canvas.getContext('2d');
    ctx.textBaseline = 'top';
    ctx.font = "14px 'Arial'";
    ctx.fillStyle = '#2563eb';
    ctx.fillRect(0, 0, 220, 40);
    ctx.fillStyle = '#f8fafc';
    ctx.fillText('osm-fingerprint', 4, 10);
    const data = canvas.toDataURL();
    return hashString(data + navigator.userAgent + (navigator.language || ''));
  } catch {
    return '';
  }
}

function cookieNames() {
  try {
    if (!document.cookie) return [];
    return document.cookie
      .split(';')
      .map((c) => c.split('=')[0].trim())
      .filter(Boolean);
  } catch {
    return [];
  }
}

export async function collectSecurityContext() {
  const server = await fetchServerContext();
  return {
    capturedAt: new Date().toISOString(),
    ip: server?.ip || 'Unavailable (local server offline)',
    userAgent: server?.userAgent || navigator.userAgent,
    sessionExpiry: 'Local-only (no account session)',
    csrfToken: server?.csrfToken || 'N/A (local-first)',
    mfaBypassState: 'N/A — no MFA configured',
    personalDataInCookies: cookieNames(),
    storedCredentials: 'None — no credentials persisted; data is local',
    paymentInformation: 'None',
    accountRecoveryDetails: 'Local-only (no account)',
    geolocation: 'Skipped (requires permission)',
    httpHeaders: server?.headers || {},
    deviceFingerprint: canvasFingerprint() || 'Unavailable'
  };
}