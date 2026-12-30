import type { DbService } from '../database/db.service';

export const DEFAULT_VALIDITY_DAYS = 365;
export const MS_PER_DAY = 24 * 60 * 60 * 1000; // Exact 24 hours in ms (86,400,000)

export type RenewalPolicy = 'stack_after_expiry' | 'immediate';

export interface ValiditySettings {
  defaultValidityDays: number;
  renewalPolicy: RenewalPolicy;
}

/**
 * Exact rolling validity calculation:
 * Always adds `validityDays * 24 hours` (ms) in UTC — never calendar months or fixed yearly dates.
 * Leap years automatically add exactly 365 × 24 hours (e.g. Jan 15 2024 → Jan 14 2025 same time).
 */
export function computeRollingExpiry(
  now: Date,
  validityDays?: number | null,
  existingExpiry?: Date | string | null,
  renewalPolicy: RenewalPolicy = 'stack_after_expiry',
): { startsAt: Date; expiresAt: Date; validityDays: number } {
  const days =
    validityDays && Number.isFinite(Number(validityDays)) && Number(validityDays) > 0
      ? Math.floor(Number(validityDays))
      : DEFAULT_VALIDITY_DAYS;

  let startsAt = new Date(now.getTime());
  if (renewalPolicy === 'stack_after_expiry' && existingExpiry) {
    const prevMs = new Date(existingExpiry).getTime();
    if (Number.isFinite(prevMs) && prevMs > now.getTime()) {
      startsAt = new Date(prevMs);
    }
  }

  const expiresAt = new Date(startsAt.getTime() + days * MS_PER_DAY);
  return { startsAt, expiresAt, validityDays: days };
}

export function computeAccessStatus(
  expiresAt: Date | string | null | undefined,
  rawStatus?: string | null,
  nowMs: number = Date.now(),
): { effectiveStatus: 'active' | 'expired' | 'revoked'; isExpired: boolean; remainingDays: number } {
  if (rawStatus === 'revoked' || rawStatus === 'cancelled') {
    return { effectiveStatus: 'revoked', isExpired: true, remainingDays: 0 };
  }
  if (!expiresAt) {
    return { effectiveStatus: 'active', isExpired: false, remainingDays: DEFAULT_VALIDITY_DAYS };
  }
  const endMs = new Date(expiresAt).getTime();
  if (!Number.isFinite(endMs) || endMs <= nowMs) {
    return { effectiveStatus: 'expired', isExpired: true, remainingDays: 0 };
  }
  const remainingDays = Math.max(0, Math.ceil((endMs - nowMs) / MS_PER_DAY));
  return { effectiveStatus: 'active', isExpired: false, remainingDays };
}

export async function getDefaultValiditySettings(db: DbService): Promise<ValiditySettings> {
  const [row] = await db.query(
    `SELECT value FROM system_settings WHERE key = 'content_validity' LIMIT 1`,
  );
  if (!row?.value) {
    return {
      defaultValidityDays: DEFAULT_VALIDITY_DAYS,
      renewalPolicy: (process.env.PASS_RENEWAL_MODE === 'immediate' ? 'immediate' : 'stack_after_expiry'),
    };
  }
  try {
    const parsed = JSON.parse(row.value);
    const days = Number(parsed.defaultValidityDays);
    return {
      defaultValidityDays: Number.isFinite(days) && days > 0 ? Math.min(Math.floor(days), 3650) : DEFAULT_VALIDITY_DAYS,
      renewalPolicy: parsed.renewalPolicy === 'immediate' ? 'immediate' : 'stack_after_expiry',
    };
  } catch {
    return { defaultValidityDays: DEFAULT_VALIDITY_DAYS, renewalPolicy: 'stack_after_expiry' };
  }
}
