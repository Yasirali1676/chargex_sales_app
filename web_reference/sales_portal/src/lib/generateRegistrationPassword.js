/**
 * Auto-generate a strong registration password for OneID partner onboarding.
 * Generated on the frontend at submit time — not shown in the form UI.
 */

export const REGISTRATION_PASSWORD_LENGTH = 8;

function randomIndex(max) {
  const buffer = new Uint32Array(1);
  crypto.getRandomValues(buffer);
  return buffer[0] % max;
}

/** 8-character password with upper, lower, digit, and symbol. */
export function generateRegistrationPassword(length = REGISTRATION_PASSWORD_LENGTH) {
  const targetLength = Math.max(Number(length) || REGISTRATION_PASSWORD_LENGTH, 6);
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghjkmnpqrstuvwxyz';
  const digits = '23456789';
  const special = '!@#$%&*';
  const all = upper + lower + digits + special;

  const chars = [
    upper[randomIndex(upper.length)],
    lower[randomIndex(lower.length)],
    digits[randomIndex(digits.length)],
    special[randomIndex(special.length)],
  ];

  while (chars.length < targetLength) {
    chars.push(all[randomIndex(all.length)]);
  }

  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = randomIndex(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }

  return chars.join('');
}
