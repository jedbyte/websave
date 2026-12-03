const ITERATIONS = 310_000;
const encoder = new TextEncoder();

function toBase64(bytes) {
  return btoa(String.fromCharCode(...new Uint8Array(bytes)));
}

function fromBase64(value) {
  return Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
}

async function derive(pin, salt, iterations = ITERATIONS) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(pin), 'PBKDF2', false, ['deriveBits']);
  return crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    key,
    256
  );
}

export async function createPinVerifier(pin) {
  if (!globalThis.crypto?.subtle) throw new Error('Secure PIN storage requires HTTPS or localhost.');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await derive(pin, salt);
  return {
    enabled: true,
    algorithm: 'PBKDF2-SHA-256',
    iterations: ITERATIONS,
    salt: toBase64(salt),
    hash: toBase64(hash)
  };
}

export async function verifyPin(pin, config) {
  if (config?.algorithm !== 'PBKDF2-SHA-256' || !config.salt || !config.hash) {
    return typeof config?.code === 'string' && config.code.length > 0 && pin === config.code;
  }

  try {
    const candidate = new Uint8Array(await derive(
      pin,
      fromBase64(config.salt),
      Number(config.iterations) || ITERATIONS
    ));
    const expected = fromBase64(config.hash);
    if (candidate.length !== expected.length) return false;
    let difference = 0;
    for (let i = 0; i < candidate.length; i += 1) difference |= candidate[i] ^ expected[i];
    return difference === 0;
  } catch {
    return false;
  }
}
