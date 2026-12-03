/**
 * Sales Portal OneID tags — mirrors backend/global_config/permissions.config.js.
 * Page access = READ, FULL, UPDATE, or DELETE. Create requires FULL.
 * Update/delete use UPDATE/DELETE when defined (Partners), else FULL.
 */

export const SP = {
  DASHBOARD: {
    READ: 'SP_DASHBOARD_VIEW',
    FULL: 'SP_DASHBOARD_FULL',
  },
  GEO: {
    READ: 'SP_GEO_VIEW',
    FULL: 'SP_GEO_FULL',
  },
  MEDIA: {
    READ: 'SP_PICTURE_UPLOAD',
    FULL: 'SP_PICTURE_UPLOAD',
    FULL_ALIASES: ['SP_DASHBOARD_FULL'],
  },
  ORDERS: {
    READ: 'SP_ORDERS_VIEW',
    FULL: 'SP_ORDERS_FULL',
    FULL_ALIASES: ['SP_ORDERS_CREATE', 'SP_ORDERS_UPDATE', 'SP_ORDERS_TRANSITION', 'SP_ORDERS_APPROVE'],
  },
  RETAILERS: {
    READ: 'SP_RETAILERS_VIEW',
    FULL: 'SP_RETAILERS_FULL',
    FULL_ALIASES: ['SP_RETAILERS_CREATE', 'SP_RETAILERS_UPDATE', 'SP_RETAILERS_DELETE', 'SP_RETAILERS_MANAGE'],
  },
  DISTRIBUTORS: {
    READ: 'SP_DISTRIBUTORS_VIEW',
    FULL: 'SP_DISTRIBUTORS_FULL',
    FULL_ALIASES: ['SP_DISTRIBUTORS_CREATE', 'SP_DISTRIBUTORS_UPDATE', 'SP_DISTRIBUTORS_DELETE'],
  },
  PARTNERS: {
    READ: 'ADMIN_PARTNER_LIST',
    READ_ALIASES: ['SP_PARTNERS_VIEW'],
    FULL: 'ADMIN_PARTNER_CREATE',
    FULL_ALIASES: ['SP_PARTNERS_FULL', 'SP_PARTNERS_CREATE'],
    UPDATE: 'ADMIN_PARTNER_UPDATE',
    UPDATE_ALIASES: ['SP_PARTNERS_FULL'],
    DELETE: 'ADMIN_PARTNER_DELETE',
    DELETE_ALIASES: ['SP_PARTNERS_FULL'],
  },
  /** Approve/update partner credit — not granted by ADMIN_PARTNER_UPDATE (Sales Person). */
  /** Credit: view = SP_CREDIT_VIEW; approve ≠ SP_PARTNERS_FULL / SP_CREDIT_VIEW. */
  CREDIT: {
    READ: 'SP_CREDIT_VIEW',
    FULL: 'ADMIN_PARTNER_CREDIT',
    FULL_ALIASES: ['SP_CREDIT_APPROVE', 'SP_CREDIT_MANAGE', 'SP_CREDIT_OVERRIDE'],
  },
  /** Contractual terms approve — not granted by SP_PARTNERS_FULL (Sales Person). */
  CONTRACTUAL_TERMS_APPROVE: {
    FULL: 'SP_CONTRACTUAL_TERMS_APPROVE',
    FULL_ALIASES: ['ADMIN_PARTNER_TERMS', 'ADMIN_PARTNER_UPDATE'],
  },
  LEDGER: {
    READ: 'SP_LEDGER_VIEW',
    READ_ALIASES: ['SP_INVOICES_VIEW'],
    FULL: 'SP_LEDGER_FULL',
    FULL_ALIASES: ['SP_LEDGER_CREATE', 'SP_LEDGER_PAYMENT', 'SP_LEDGER_INVOICE', 'SP_PAYMENTS_CREATE', 'SP_INVOICES_MANAGE'],
  },
  INVOICES: {
    READ: 'SP_INVOICES_VIEW',
    READ_ALIASES: ['SP_LEDGER_VIEW', 'SP_LEDGER_FULL', 'SP_LEDGER_CREATE', 'SP_LEDGER_PAYMENT', 'SP_LEDGER_INVOICE', 'SP_PAYMENTS_CREATE', 'SP_INVOICES_MANAGE'],
    FULL: 'SP_INVOICES_MANAGE',
    FULL_ALIASES: ['SP_LEDGER_FULL', 'SP_LEDGER_CREATE', 'SP_LEDGER_PAYMENT', 'SP_LEDGER_INVOICE', 'SP_PAYMENTS_CREATE'],
  },
  INVENTORY: {
    READ: 'SP_INVENTORY_VIEW',
    FULL: 'SP_INVENTORY_FULL',
    FULL_ALIASES: ['SP_INVENTORY_CREATE', 'SP_INVENTORY_MANAGE', 'SP_INVENTORY_ADJUST'],
  },
  PRODUCTS: {
    READ: 'SP_PRODUCTS_VIEW',
    READ_ALIASES: ['SP_INVENTORY_VIEW', 'SP_INVENTORY_FULL', 'SP_INVENTORY_CREATE', 'SP_INVENTORY_MANAGE'],
    FULL: 'SP_PRODUCTS_FULL',
    FULL_ALIASES: ['SP_PRODUCTS_CREATE', 'SP_PRODUCTS_UPDATE', 'SP_PRODUCTS_DELETE'],
  },
  DISPATCH: {
    READ: 'SP_DISPATCH_VIEW',
    FULL: 'SP_DISPATCH_FULL',
    FULL_ALIASES: ['SP_DISPATCH_CREATE', 'SP_DISPATCH_TRANSITION', 'SP_DISPATCH_SCAN'],
  },
  KYC: {
    READ: 'SP_KYC_VIEW',
    FULL: 'SP_KYC_FULL',
    FULL_ALIASES: ['SP_KYC_CREATE', 'SP_KYC_UPLOAD'],
  },
  /** Approve/reject KYC — not granted by SP_KYC_FULL / CREATE / UPLOAD (Sales Person). */
  KYC_APPROVE: {
    FULL: 'SP_KYC_APPROVE',
    FULL_ALIASES: ['SP_KYC_TRANSITION'],
  },
  ONBOARDING_FORM: {
    READ: 'SP_ONBOARDING_FORM_VIEW',
    READ_ALIASES: ['SP_KYC_VIEW', 'SP_DASHBOARD_VIEW', 'SP_RETAILERS_VIEW'],
    FULL: 'SP_ONBOARDING_FORM_MANAGE',
    FULL_ALIASES: ['SP_ONBOARDING_FORM_FULL', 'SP_RETAILERS_UPDATE'],
  },
  ORGANIZATION: {
    READ: 'SP_ORGANIZATION_VIEW',
    READ_ALIASES: ['SP_DASHBOARD_VIEW'],
    FULL: 'SP_ORGANIZATION_FULL',
  },
  API_KEYS: {
    READ: 'SP_API_KEYS_VIEW',
    READ_ALIASES: ['SP_APIKEYS_VIEW'],
    FULL: 'SP_API_KEYS_FULL',
    FULL_ALIASES: ['SP_API_KEYS_CREATE', 'SP_API_KEYS_DELETE', 'SP_APIKEYS_CREATE', 'SP_APIKEYS_DELETE'],
  },
  INVITATIONS: {
    READ: 'SP_INVITATIONS_VIEW',
    FULL: 'SP_INVITATIONS_FULL',
    FULL_ALIASES: ['SP_INVITATIONS_CREATE', 'SP_INVITATIONS_CANCEL'],
  },
  NOTIFICATIONS: {
    READ: 'SP_NOTIFICATIONS_VIEW',
    READ_ALIASES: ['SP_DASHBOARD_VIEW'],
    FULL: 'SP_NOTIFICATIONS_FULL',
    FULL_ALIASES: ['SP_NOTIFICATIONS_BROADCAST'],
  },
  PRICE_LISTS: {
    READ: 'SP_PRICE_LISTS_VIEW',
    READ_ALIASES: ['SP_PRICE_LIST_VIEW'],
    FULL: 'SP_PRICE_LISTS_MANAGE',
    FULL_ALIASES: ['SP_PRICE_LISTS_FULL', 'SP_PRICE_LIST_CREATE', 'SP_PRICE_LIST_UPDATE'],
  },
  /**
   * Prospects — mirrors backend permissions.config.js SP.PROSPECTS.
   * MANAGE is visibility-only (READ_ALIASES); never in FULL/UPDATE/DELETE aliases.
   */
  PROSPECTS: {
    READ: 'SP_PROSPECTS_VIEW',
    READ_ALIASES: ['SP_PROSPECTS_MANAGE'],
    FULL: 'SP_PROSPECTS_FULL',
    FULL_ALIASES: ['SP_PROSPECTS_CREATE'],
    UPDATE: 'SP_PROSPECTS_UPDATE',
    UPDATE_ALIASES: ['SP_PROSPECTS_FULL'],
    DELETE: 'SP_PROSPECTS_DELETE',
    DELETE_ALIASES: ['SP_PROSPECTS_FULL'],
    MANAGE: 'SP_PROSPECTS_MANAGE',
  },
};

export const HOME_CANDIDATES = [
  { path: '/dashboard', module: 'DASHBOARD' },
  { path: '/partners', module: 'PARTNERS' },
  { path: '/partners/kyc', module: 'KYC' },
  { path: '/prospects', module: 'PROSPECTS' },
  { path: '/orders', module: 'ORDERS' },
  { path: '/product-catalog', module: 'PRODUCTS' },
  { path: '/inventory', module: 'INVENTORY' },
  { path: '/deliveries', module: 'DISPATCH' },
  { path: '/invoices', module: 'LEDGER' },
  { path: '/invoices', module: 'INVOICES' },
  { path: '/settings/organization', module: 'ORGANIZATION' },
  { path: '/settings/invitations', module: 'INVITATIONS' },
  { path: '/settings/api-keys', module: 'API_KEYS' },
  { path: '/settings/price-lists', module: 'PRICE_LISTS' },
  { path: '/settings/form-builder', module: 'ONBOARDING_FORM' },
  { path: '/settings/kyc-document-types', module: 'ONBOARDING_FORM' },
  { path: '/partners/onboard', module: 'PARTNERS', access: 'write' },
];

export const SETTINGS_HOME_CANDIDATES = [
  { path: '/settings/organization', module: 'ORGANIZATION' },
  { path: '/settings/invitations', module: 'INVITATIONS' },
  { path: '/settings/api-keys', module: 'API_KEYS' },
  { path: '/settings/price-lists', module: 'PRICE_LISTS' },
  { path: '/settings/form-builder', module: 'ONBOARDING_FORM' },
  { path: '/settings/kyc-document-types', module: 'ONBOARDING_FORM' },
  // Compat: Settings → Register Partner tab still links here; route redirects to /partners/onboard
  { path: '/settings/register-customer', module: 'PARTNERS', access: 'write' },
];

export const PARTNERS_HOME_CANDIDATES = [
  { path: '/partners', module: 'PARTNERS' },
  { path: '/partners/kyc', module: 'KYC' },
];
