import { EnvManager } from './envManager.js';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const envManager = new EnvManager(rootDir);

const DODO_API_BASE_TEST = 'https://test.dodopayments.com';
const DODO_API_BASE_LIVE = 'https://live.dodopayments.com';
const DODO_CHECKOUT_BASE = 'https://pay.dodopayments.com';

function getDodoConfig() {
  const { values } = envManager.getPayload();
  const apiKey = process.env.DODO_API_KEY || values.DODO_API_KEY;
  const isTestKey = apiKey?.startsWith('dodo_test_');
  return {
    apiKey,
    productId: process.env.DODO_PRODUCT_ID || values.DODO_PRODUCT_ID,
    webhookSecret: process.env.DODO_WEBHOOK_SECRET || values.DODO_WEBHOOK_SECRET,
    checkoutUrl: process.env.DODO_CHECKOUT_URL || values.DODO_CHECKOUT_URL || DODO_CHECKOUT_BASE,
    returnUrl: process.env.DODO_RETURN_URL || values.DODO_RETURN_URL || 'https://websave.net',
    apiBase: isTestKey ? DODO_API_BASE_TEST : DODO_API_BASE_LIVE
  };
}

function assertDodoConfigured() {
  const config = getDodoConfig();
  if (!config.apiKey || !config.productId) {
    throw new Error('Dodo Payments is not configured. Set DODO_API_KEY and DODO_PRODUCT_ID in the server environment.');
  }
  return config;
}

async function dodoFetch(endpoint, options = {}) {
  const config = assertDodoConfigured();
  const url = `${config.apiBase}${endpoint}`;

  const response = await fetch(url, {
    ...options,
    headers: {
      'Authorization': `Bearer ${config.apiKey}`,
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'User-Agent': 'WebSave-API/1.0 (+https://websave.net)',
      ...(options.headers || {})
    }
  });

  const responseText = await response.text();
  let data = {};
  try {
    data = responseText ? JSON.parse(responseText) : {};
  } catch {
    data = { message: responseText.slice(0, 300) };
  }

  if (!response.ok) {
    const message = data.message || data.error?.message || data.error || data.detail || `Dodo Payments API error: ${response.status}`;
    const error = new Error(typeof message === 'string' ? message : `Dodo Payments API error: ${response.status}`);
    error.status = response.status;
    error.source = 'dodo';
    error.edge = {
      server: response.headers.get('server'),
      cfRay: response.headers.get('cf-ray'),
      cfMitigated: response.headers.get('cf-mitigated'),
      contentType: response.headers.get('content-type')
    };
    const isHtmlForbidden = response.status === 403 && error.edge.contentType?.includes('text/html');
    error.code = isHtmlForbidden ? 'DODO_EDGE_FORBIDDEN' : data.code || data.error_code || null;
    if (isHtmlForbidden) {
      error.message = 'Dodo edge returned an HTML 403 before the API returned a JSON response.';
    }
    error.data = data;
    throw error;
  }

  return data;
}

export async function createCheckoutSession(email, metadata = {}) {
  const config = assertDodoConfigured();

  const data = await dodoFetch('/checkout-sessions', {
    method: 'POST',
    body: JSON.stringify({
      product_cart: [{ product_id: config.productId, quantity: 1 }],
      customer: { email },
      metadata: { email, ...metadata },
      return_url: `${config.returnUrl.replace(/\/$/, '')}/?payment=complete`
    })
  });

  // Dodo's checkout session response uses checkout_url, while the frontend
  // route consumes the normalized `url` property.
  return { ...data, url: data.checkout_url || data.url };
}

export async function getSubscriptionByEmail(email) {
  assertDodoConfigured();

  const data = await dodoFetch(`/customers?email=${encodeURIComponent(email)}`);
  const customers = data.items || data.customers || [];
  if (customers.length === 0) {
    return null;
  }

  const customer = customers.find((item) => item.email?.toLowerCase() === email.toLowerCase()) || customers[0];
  const customerId = customer.customer_id || customer.id;
  if (!customerId) return null;
  const subsData = await dodoFetch(`/subscriptions?customer_id=${encodeURIComponent(customerId)}`);
  const subscriptions = subsData.items || subsData.subscriptions || [];
  if (subscriptions.length === 0) {
    return null;
  }

  return subscriptions.find((item) => ['active', 'trialing'].includes(item.status))
    || subscriptions.sort((a, b) => Date.parse(b.created_at || 0) - Date.parse(a.created_at || 0))[0];
}

export function verifyWebhookSignature(payload, signature, webhookSecret) {
  if (!payload || !signature || !webhookSecret || typeof signature !== 'object') return false;
  const { id, timestamp, value } = signature;
  if (!id || !timestamp || !value) return false;

  const timestampSeconds = Number(timestamp);
  if (!Number.isFinite(timestampSeconds) || Math.abs(Date.now() / 1000 - timestampSeconds) > 300) {
    return false;
  }

  const secretValue = webhookSecret.startsWith('whsec_')
    ? webhookSecret.slice('whsec_'.length)
    : webhookSecret;
  const key = webhookSecret.startsWith('whsec_')
    ? Buffer.from(secretValue, 'base64')
    : Buffer.from(secretValue, 'utf8');
  if (!key.length) return false;

  const expected = createHmac('sha256', key)
    .update(`${id}.${timestamp}.${payload}`, 'utf8')
    .digest('base64');
  const candidates = String(value).split(/\s+/).flatMap((entry) => {
    const comma = entry.indexOf(',');
    return comma === -1 ? [entry] : [entry.slice(comma + 1)];
  });
  return candidates.some((candidate) => {
    const actualBuffer = Buffer.from(candidate);
    const expectedBuffer = Buffer.from(expected);
    return actualBuffer.length === expectedBuffer.length && timingSafeEqual(actualBuffer, expectedBuffer);
  });
}

export async function cancelSubscription(subscriptionId) {
  const data = await dodoFetch(`/subscriptions/${encodeURIComponent(subscriptionId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ cancel_at_next_billing_date: true })
  });
  
  return data;
}

export { getDodoConfig, assertDodoConfigured };
