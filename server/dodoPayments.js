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
      ...(options.headers || {})
    }
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(data.message || `Dodo Payments API error: ${response.status}`);
    error.status = response.status;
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
      success_url: `${config.checkoutUrl}/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${config.checkoutUrl}/cancel?session_id={CHECKOUT_SESSION_ID}`
    })
  });

  // Dodo's checkout session response uses checkout_url, while the frontend
  // route consumes the normalized `url` property.
  return { ...data, url: data.checkout_url || data.url };
}

export async function getSubscriptionByEmail(email) {
  const config = assertDodoConfigured();
  
  const data = await dodoFetch(`/customers?email=${encodeURIComponent(email)}`);
  
  if (!data.customers || data.customers.length === 0) {
    return null;
  }
  
  const customer = data.customers[0];
  
  const subsData = await dodoFetch(`/subscriptions?customer_id=${customer.id}`);
  
  if (!subsData.subscriptions || subsData.subscriptions.length === 0) {
    return null;
  }
  
  return subsData.subscriptions[0];
}

export function verifyWebhookSignature(payload, signature, webhookSecret) {
  if (
    typeof payload !== 'string' ||
    typeof signature !== 'string' ||
    typeof webhookSecret !== 'string' ||
    !webhookSecret ||
    !/^[a-f\d]{64}$/i.test(signature)
  ) return false;

  const expectedSignature = createHmac('sha256', webhookSecret)
    .update(payload, 'utf8')
    .digest('hex');

  return timingSafeEqual(
    Buffer.from(signature, 'hex'),
    Buffer.from(expectedSignature, 'hex')
  );
}

export async function cancelSubscription(subscriptionId) {
  const config = assertDodoConfigured();
  
  const data = await dodoFetch(`/subscriptions/${subscriptionId}/cancel`, {
    method: 'POST'
  });
  
  return data;
}

export { getDodoConfig, assertDodoConfigured };
