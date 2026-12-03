const COOKIE_HASH_PREFIX = '#cookies=';

export function buildCookieBookmarklet(origin) {
  const base = String(origin || (typeof window !== 'undefined' ? window.location.origin : '')).replace(/\/$/, '');
  return `javascript:(function(){try{var c=document.cookie||'';var d=document.domain||'';window.open('${base}/${COOKIE_HASH_PREFIX}'+encodeURIComponent(c)+'&domain='+encodeURIComponent(d),'_blank');}catch(e){alert('Cookie capture failed: '+e);}})();`;
}

export function parseCookieString(raw) {
  return String(raw || '')
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((pair) => {
      const idx = pair.indexOf('=');
      const name = (idx >= 0 ? pair.slice(0, idx) : pair).trim();
      const value = idx >= 0 ? pair.slice(idx + 1).trim() : '';
      if (!name) return null;
      return {
        name,
        value,
        domain: '',
        path: '/',
        expires: null,
        httpOnly: false,
        secure: false,
        sameSite: 'Lax'
      };
    })
    .filter(Boolean);
}

export function readCookieCapture(hash) {
  const value = String(hash || '');
  if (!value.startsWith(COOKIE_HASH_PREFIX)) return { cookies: [], domain: '' };
  const rest = value.slice(COOKIE_HASH_PREFIX.length);
  const domainIndex = rest.indexOf('&domain=');
  const cookiePart = domainIndex >= 0 ? rest.slice(0, domainIndex) : rest;
  const domainPart = domainIndex >= 0 ? rest.slice(domainIndex + '&domain='.length) : '';
  try {
    return {
      cookies: parseCookieString(decodeURIComponent(cookiePart)),
      domain: decodeURIComponent(domainPart)
    };
  } catch {
    return { cookies: [], domain: '' };
  }
}

export function clearCookieHash() {
  if (typeof window === 'undefined') return;
  const { pathname, search } = window.location;
  window.history.replaceState(null, '', `${pathname}${search}`);
}