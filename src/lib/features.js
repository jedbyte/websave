export const TIERS = {
  FREE: {
    id: 'free',
    name: 'WebSave Free',
    price: 0,
    priceLabel: '$0',
    period: 'forever',
    tagline: 'The complete core experience.',
    features: [
      { text: 'Unlimited Spaces and Collections', included: true },
      { text: 'Save and organise links', included: true },
      { text: 'Open collections and groups of tabs', included: true },
      { text: 'Favorites', included: true },
      { text: 'Collection notes', included: true },
      { text: 'Manual backups and restore', included: true },
      { text: 'Basic recovery — latest snapshot, 24h', included: true },
      { text: 'Light and dark themes', included: true },
      { text: 'Basic customisation (taskbar, view modes)', included: true },
      { text: 'Search, filters, and command palette', included: true },
      { text: 'Daily links history', included: true },
      { text: 'Cookies & groups management', included: true },
      { text: 'Password storage (local)', included: true }
    ]
  },
  PRO: {
    id: 'pro',
    name: 'WebSave Pro',
    price: 20,
    priceLabel: '$20',
    period: '/month',
    tagline: 'Everything in Free, plus advanced capabilities.',
    highlight: true,
    features: [
      { text: 'Everything in WebSave Free', included: true, bold: true },
      { text: 'Extended recovery history — up to 50 snapshots, 90 days', included: true },
      { text: 'Advanced backups — scheduled backups + more versions', included: true },
      { text: 'Encrypted exports — portable encrypted .txt backups', included: true },
      { text: 'Bulk management — multi-select collections, move, delete, export', included: true },
      { text: 'Advanced duplicate detection — find duplicates across Spaces', included: true },
      { text: 'Collection sharing — encrypted shareable collection files', included: true },
      { text: 'Advanced import/export — selective export + merge/replace import', included: true },
      { text: 'Custom colored sidebar — full sidebar color tint', included: true }
    ]
  }
};

export function isProUser(subscription) {
  if (!subscription) return false;
  // Keep compatibility with older locally cached plans that had only isPro,
  // but never let that cache override an explicit subscription status/expiry.
  if (subscription.isPro === true && !subscription.subscriptionStatus) return true;
  if (subscription.subscriptionStatus !== 'active') return false;
  if (subscription.subscriptionCurrentPeriodEnd) {
    const endDate = subscription.subscriptionCurrentPeriodEnd.toDate
      ? subscription.subscriptionCurrentPeriodEnd.toDate()
      : new Date(subscription.subscriptionCurrentPeriodEnd);
    if (!Number.isFinite(endDate.getTime()) || endDate <= new Date()) return false;
  }
  return true;
}

export function hasProAccess(subscription) {
  return isProUser(subscription);
}

export const PRO_FEATURES = {
  EXTENDED_RECOVERY: 'extended_recovery',
  SCHEDULED_BACKUPS: 'scheduled_backups',
  ENCRYPTED_EXPORTS: 'encrypted_exports',
  BULK_MANAGEMENT: 'bulk_management',
  DUPLICATE_DETECTION: 'duplicate_detection',
  COLLECTION_SHARING: 'collection_sharing',
  ADVANCED_IMPORT_EXPORT: 'advanced_import_export',
  CUSTOM_SIDEBAR: 'custom_sidebar'
};

// Recovery retention per tier (used by the client display filter).
export const RECOVERY_LIMITS = {
  FREE: { maxSnapshots: 1, windowDays: 1 },
  PRO: { maxSnapshots: 50, windowDays: 90 }
};
