const ITERATIONS = 150000;
const ENVELOPE_VERSION = 1;

function toBase64(bytes) {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function fromBase64(b64) {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function deriveKey(password, salt, account) {
  const baseKey = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  const saltBytes = new TextEncoder().encode(`${account || 'local'}|${salt}`);
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations: ITERATIONS,
      hash: 'SHA-256'
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptBackup(payload, password, account = 'local') {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const salt = toBase64(crypto.getRandomValues(new Uint8Array(16)));
  const key = await deriveKey(password, salt, account);
  const encoded = new TextEncoder().encode(JSON.stringify(payload));
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);
  return JSON.stringify({
    v: ENVELOPE_VERSION,
    alg: 'AES-GCM',
    kdf: 'PBKDF2-SHA256',
    iter: ITERATIONS,
    salt,
    iv: toBase64(iv),
    ct: toBase64(new Uint8Array(cipher)),
    account: account || 'local'
  });
}

export async function decryptBackup(text, password, account = 'local') {
  const envelope = JSON.parse(text);
  if (!envelope || envelope.v !== ENVELOPE_VERSION || !envelope.ct) {
    throw new Error('Not a valid encrypted backup file.');
  }
  const accountForDecrypt = envelope.account || account || 'local';
  const key = await deriveKey(password, envelope.salt, accountForDecrypt);
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: fromBase64(envelope.iv) },
    key,
    fromBase64(envelope.ct)
  );
  return JSON.parse(new TextDecoder().decode(plain));
}

export function isEncryptedEnvelope(text) {
  try {
    const parsed = JSON.parse(text);
    return parsed && parsed.v === ENVELOPE_VERSION && parsed.ct;
  } catch {
    return false;
  }
}