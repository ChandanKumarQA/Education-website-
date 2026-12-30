import {
  computeAccessStatus,
  computeRollingExpiry,
  MS_PER_DAY,
} from '../src/common/validity';

describe('Rolling 365 × 24h Content Validity', () => {
  it('calculates exact 365 × 24 hours from purchase timestamp in a non-leap year', () => {
    // 15 January 2026, 02:30 PM IST (09:00 UTC)
    const purchased = new Date('2026-01-15T09:00:00.000Z');
    const { startsAt, expiresAt, validityDays } = computeRollingExpiry(purchased, 365);
    expect(validityDays).toBe(365);
    expect(startsAt.toISOString()).toBe('2026-01-15T09:00:00.000Z');
    expect(expiresAt.toISOString()).toBe('2027-01-15T09:00:00.000Z');
    expect(expiresAt.getTime() - purchased.getTime()).toBe(365 * MS_PER_DAY);
  });

  it('handles 30 December 2026 exact rolling expiry', () => {
    const purchased = new Date('2026-12-30T11:02:15.500Z');
    const { expiresAt } = computeRollingExpiry(purchased, 365);
    expect(expiresAt.toISOString()).toBe('2027-12-30T11:02:15.500Z');
  });

  it('handles leap year strictly as 365 × 24 hours (not 366 calendar days)', () => {
    const purchased = new Date('2024-01-15T09:00:00.000Z');
    const { expiresAt } = computeRollingExpiry(purchased, 365);
    expect(expiresAt.toISOString()).toBe('2025-01-14T09:00:00.000Z');
    expect(expiresAt.getTime() - purchased.getTime()).toBe(365 * 24 * 60 * 60 * 1000);
  });

  it('defaults to 365 days when validityDays is null or 0', () => {
    const purchased = new Date('2026-05-01T12:00:00.000Z');
    expect(computeRollingExpiry(purchased, null).expiresAt.toISOString()).toBe('2027-05-01T12:00:00.000Z');
    expect(computeRollingExpiry(purchased, 0).expiresAt.toISOString()).toBe('2027-05-01T12:00:00.000Z');
  });

  it('stacks renewal after existing active expiry when renewalPolicy = stack_after_expiry', () => {
    const now = new Date('2026-06-01T10:00:00.000Z');
    const existing = new Date('2026-12-01T10:00:00.000Z');
    const { startsAt, expiresAt } = computeRollingExpiry(now, 365, existing, 'stack_after_expiry');
    expect(startsAt.toISOString()).toBe('2026-12-01T10:00:00.000Z');
    expect(expiresAt.toISOString()).toBe('2027-12-01T10:00:00.000Z');
  });

  it('starts renewal immediately when renewalPolicy = immediate or existing expiry has passed', () => {
    const now = new Date('2026-06-01T10:00:00.000Z');
    const future = new Date('2026-12-01T10:00:00.000Z');
    const past = new Date('2026-01-01T10:00:00.000Z');
    expect(computeRollingExpiry(now, 365, future, 'immediate').expiresAt.toISOString()).toBe('2027-06-01T10:00:00.000Z');
    expect(computeRollingExpiry(now, 365, past, 'stack_after_expiry').expiresAt.toISOString()).toBe('2027-06-01T10:00:00.000Z');
  });

  it('blocks access at the exact expiry millisecond', () => {
    const exp = new Date('2027-01-15T09:00:00.000Z');
    expect(computeAccessStatus(exp, 'active', exp.getTime() - 1).effectiveStatus).toBe('active');
    expect(computeAccessStatus(exp, 'active', exp.getTime()).effectiveStatus).toBe('expired');
    expect(computeAccessStatus(exp, 'active', exp.getTime() + 1000).remainingDays).toBe(0);
    expect(computeAccessStatus(exp, 'revoked', exp.getTime() - MS_PER_DAY).effectiveStatus).toBe('revoked');
  });
});
