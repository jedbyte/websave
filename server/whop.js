import { EnvManager } from './envManager.js';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const envManager = new EnvManager(rootDir);

const WHOP_API_BASE = 'https://api.whop.com/api/v1';
const WHOP_API_VERSION_DATE = '2026-12-01';

function getWhopConfig() {
  const { values } = envManager.getPayload();
  return {
    apiKey: values.WHOP_API_KEY || process.env.WHOP_API_KEY,
    accountId: values.WHOP_ACCOUNT_ID || process.env.WHOP_ACCOUNT_ID,
    planId: values.WHOP_PLAN_ID || process.env.WHOP_PLAN_ID,
    webhookSecret: values.WHOP_WEBHOOK_SECRET || process.env.WHOP_WEBHOOK_SECRET
  };
}

function assertWhopConfigured() {
  const config = getWhopConfig();
  if (!config.apiKey || !config.accountId || !config.planId) {
    throw new Error('Whop is not configured. Set WHOP_API_KEY, WHOP_ACCOUNT_ID, and WHOP_PLAN_ID in the server environment (.env or Render env vars)');
  }
  return config;
}

async function whopFetch(path, options = {}) {
  const config = assertWhopConfigured();
  const url = `${WHOP_API_BASE}${path}`;

  const response = await fetch(url, {
    ...options,
    headers: {
      'Authorization': `Bearer ${config.apiKey}`,
      'Content-Type': 'application/json',
      'Api-Version-Date': WHOP_API_VERSION_DATE,
      ...(options.headers || {})
    }
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(data.message || `Whop API error: ${response.status}`);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}

export async function mintAccountScopedUserToken(whopUserId) {
  const config = assertWhopConfigured();

  const scopedActions = [
    'payments:create',
    'payments:read'
  ];

  const data = await whopFetch(`/accounts/${config.accountId}/user_tokens`, {
    method: 'POST',
    body: JSON.stringify({
      user_id: whopUserId,
      scoped_actions: scopedActions,
      expires_in: 3600
    })
  });

  return data.user_token;
}

export async function createPaymentFromConfirmationToken(confirmationToken) {
  const config = assertWhopConfigured();

  const data = await whopFetch('/payments', {
    method: 'POST',
    body: JSON.stringify({
      confirmation_token: confirmationToken,
      plan_id: config.planId
    })
  });

  return data.payment;
}

export async function getWhopMembershipsByUserId(whopUserId) {
  const config = assertWhopConfigured();
  const data = await whopFetch(`/users/${whopUserId}/memberships`);
  return data.memberships || [];
}

// Retrieve the user that owns the configured API key (reserved id "me"),
// with account-specific profile overrides for the configured account.
export async function getCurrentWhopUser() {
  const config = assertWhopConfigured();
  const query = config.accountId ? `?account_id=${encodeURIComponent(config.accountId)}` : '';
  const data = await whopFetch(`/users/me${query}`);
  return data;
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

export { getWhopConfig, assertWhopConfigured };
