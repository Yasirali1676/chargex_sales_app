/**
 * Session draft for Retailer / partner registration wizard.
 * Survives page refresh within the same browser tab session.
 *
 * Only wizard step 2+ (after OneID / lookup) is persisted. Returning to lookup
 * clears the draft so a new search cannot mix with a previous profile fill.
 */

const DRAFT_VERSION = 1;
const STORAGE_PREFIX = 'sp.register.draft.v1';

export function registrationDraftStorageKey(partnerType) {
  const type = String(partnerType || 'UNKNOWN').trim().toUpperCase() || 'UNKNOWN';
  return `${STORAGE_PREFIX}:${type}`;
}

/** Named wizard steps after lookup (1-indexed in UI). */
export function getRegistrationWizardSteps({
  selectedType,
  isInstaller = false,
  addShopMode = false,
} = {}) {
  if (addShopMode) {
    return {
      totalSteps: 1,
      labels: ['Add Shop'],
    };
  }
  if (selectedType === 'RETAILER') {
    return {
      totalSteps: 5,
      labels: ['OneID Details', 'Business Profile', 'Shops', 'Credit & Terms', 'KYC'],
    };
  }
  if (isInstaller || selectedType === 'INSTALLER') {
    return {
      totalSteps: 3,
      labels: ['OneID Details', 'CNIC Identity', 'Location'],
    };
  }
  if (selectedType === 'END_USER') {
    return {
      totalSteps: 2,
      labels: ['Identity', 'Location'],
    };
  }
  if (selectedType === 'DISTRIBUTOR') {
    return {
      totalSteps: 5,
      labels: ['OneID Details', 'Business Profile', 'Coverage Areas', 'Warehouses', 'KYC'],
    };
  }
  if (selectedType === 'CORPORATE') {
    return {
      totalSteps: 5,
      labels: ['OneID Details', 'Business Profile', 'Offices', 'Credit & Terms', 'KYC'],
    };
  }
  return {
    totalSteps: 3,
    labels: ['Details', 'Location', 'KYC'],
  };
}

export function readRegistrationDraft(partnerType) {
  if (typeof window === 'undefined' || !window.sessionStorage) return null;
  try {
    const raw = window.sessionStorage.getItem(registrationDraftStorageKey(partnerType));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== DRAFT_VERSION) return null;
    if (parsed.partnerType && partnerType
      && String(parsed.partnerType).toUpperCase() !== String(partnerType).toUpperCase()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function writeRegistrationDraft(partnerType, draft) {
  if (typeof window === 'undefined' || !window.sessionStorage) return;
  if (!partnerType) return;
  try {
    const payload = {
      version: DRAFT_VERSION,
      partnerType: String(partnerType).toUpperCase(),
      updatedAt: new Date().toISOString(),
      ...draft,
    };
    window.sessionStorage.setItem(
      registrationDraftStorageKey(partnerType),
      JSON.stringify(payload),
    );
  } catch {
    // Quota / private mode — ignore
  }
}

export function clearRegistrationDraft(partnerType) {
  if (typeof window === 'undefined' || !window.sessionStorage) return;
  try {
    if (partnerType) {
      window.sessionStorage.removeItem(registrationDraftStorageKey(partnerType));
      return;
    }
    const keys = [];
    for (let i = 0; i < window.sessionStorage.length; i += 1) {
      const key = window.sessionStorage.key(i);
      if (key && key.startsWith(STORAGE_PREFIX)) keys.push(key);
    }
    keys.forEach((key) => window.sessionStorage.removeItem(key));
  } catch {
    // ignore
  }
}
