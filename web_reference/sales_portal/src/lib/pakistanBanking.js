/**
 * Pakistan identity / banking input helpers for KYC + partner forms.
 */

const CNIC_DIGITS = 13;

/** Digits only → 12345-1234567-1 */
export function formatCnicInput(raw) {
  const digits = String(raw || '').replace(/\D/g, '').slice(0, CNIC_DIGITS);
  if (digits.length <= 5) return digits;
  if (digits.length <= 12) return `${digits.slice(0, 5)}-${digits.slice(5)}`;
  return `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12)}`;
}

export function isValidCnic(raw) {
  return String(raw || '').replace(/\D/g, '').length === CNIC_DIGITS;
}

/** NTN is typically 7–9 digits (FBR). */
export function formatNtnInput(raw) {
  return String(raw || '').replace(/\D/g, '').slice(0, 9);
}

export function isValidNtn(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 9;
}

/** PK IBAN: PK + 2 check digits + 20 alphanumeric = 24 chars. */
export function formatIbanInput(raw) {
  const cleaned = String(raw || '').replace(/\s+/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!cleaned) return '';
  let next = cleaned;
  if (!next.startsWith('PK')) {
    // Prefer forcing PK prefix when user types digits first.
    if (/^\d/.test(next)) next = `PK${next}`;
  }
  return next.slice(0, 24);
}

export function isValidPkIban(raw) {
  const value = String(raw || '').replace(/\s+/g, '').toUpperCase();
  return /^PK\d{2}[A-Z0-9]{20}$/.test(value);
}

/** Local bank account numbers are digit-only (typically 8–20). */
export function formatBankAccountInput(raw) {
  return String(raw || '').replace(/\D/g, '').slice(0, 20);
}

export function isValidPkBankAccount(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  return digits.length >= 8 && digits.length <= 20;
}
