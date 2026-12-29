const COMMON_PASSWORDS = new Set([
  'password',
  'password1',
  'password123',
  '12345678',
  '123456789',
  '1234567890',
  'qwerty123',
  'admin123',
  'letmein1',
  'welcome1',
  'iloveyou1',
  'abc12345',
  'india123',
  'preparena1',
]);

export function validatePassword(password: string): { ok: boolean; error?: string } {
  if (typeof password !== 'string' || password.length < 8 || password.length > 64) {
    return { ok: false, error: 'Password must be 8 to 64 characters long' };
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return { ok: false, error: 'Password must include at least one letter and one digit' };
  }
  if (COMMON_PASSWORDS.has(password.toLowerCase())) {
    return { ok: false, error: 'This password is too common. Choose a stronger password' };
  }
  return { ok: true };
}

export function normalizeIndianMobile(input: string): string {
  const digits = input.replace(/[^\d]/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits;
}

export function isValidIndianMobile(input: string): boolean {
  return /^[6-9]\d{9}$/.test(normalizeIndianMobile(input));
}
