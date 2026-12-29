import {
  calcDiscountPercent,
  calcProrationCredit,
  computePassPrice,
  CouponRule,
  validateCouponRule,
} from '../src/modules/pass/pricing';

const baseCoupon = (overrides: Partial<CouponRule> = {}): CouponRule => ({
  id: 'cp-1',
  code: 'SAVE10',
  status: 'active',
  discountType: 'percent',
  percentOff: 10,
  flatOffPaise: null,
  maxDiscountPaise: 5000,
  minOrderPaise: 10000,
  startsAt: null,
  expiresAt: null,
  maxUses: 100,
  usedCount: 0,
  userLimit: 1,
  userUsedCount: 0,
  firstPurchaseOnly: false,
  isFirstPurchase: true,
  applicablePlanIds: null,
  channels: ['web'],
  ...overrides,
});

describe('Pass pricing & coupon engine', () => {
  it('calculates discount percent rounded down (SUB-003)', () => {
    expect(calcDiscountPercent(99900, 39900)).toBe(60);
    expect(calcDiscountPercent(10000, 10000)).toBe(0);
    expect(calcDiscountPercent(0, 500)).toBe(0);
  });

  it('matches SRS §4.1 example: ₹399 with SAVE10 (10% max ₹50) -> save ₹39.90', () => {
    const res = validateCouponRule(baseCoupon(), {
      planId: 'yearly',
      planPricePaise: 39900,
      channel: 'web',
    });
    expect(res).toEqual({
      valid: true,
      discountPaise: 3990,
      message: 'SAVE10 applied. You save ₹39.90',
    });
  });

  it('enforces coupon cap, min order, first purchase, expiry & limits in exact order', () => {
    expect(validateCouponRule(null, { planId: 'y', planPricePaise: 39900, channel: 'web' }).message).toBe(
      'This code is not valid',
    );
    expect(
      validateCouponRule(baseCoupon({ startsAt: new Date(Date.now() + 86400_000) }), {
        planId: 'y',
        planPricePaise: 39900,
        channel: 'web',
      }).message,
    ).toBe('This offer has not started');
    expect(
      validateCouponRule(baseCoupon({ expiresAt: new Date(Date.now() - 1000) }), {
        planId: 'y',
        planPricePaise: 39900,
        channel: 'web',
      }).message,
    ).toBe('This coupon has expired');
    expect(
      validateCouponRule(baseCoupon({ applicablePlanIds: ['other'] }), {
        planId: 'y',
        planPricePaise: 39900,
        channel: 'web',
      }).message,
    ).toBe('Not valid for this plan');
    expect(
      validateCouponRule(baseCoupon({ minOrderPaise: 50000 }), {
        planId: 'y',
        planPricePaise: 39900,
        channel: 'web',
      }).message,
    ).toBe('Add ₹101 more to use this code');
    expect(
      validateCouponRule(baseCoupon({ firstPurchaseOnly: true, isFirstPurchase: false }), {
        planId: 'y',
        planPricePaise: 39900,
        channel: 'web',
      }).message,
    ).toBe('For first purchase only');
    expect(
      validateCouponRule(baseCoupon({ maxUses: 5, usedCount: 5 }), {
        planId: 'y',
        planPricePaise: 39900,
        channel: 'web',
      }).message,
    ).toBe('Offer fully redeemed');
    expect(
      validateCouponRule(baseCoupon({ userLimit: 1, userUsedCount: 1 }), {
        planId: 'y',
        planPricePaise: 39900,
        channel: 'web',
      }).message,
    ).toBe('You have already used this code');
    // Max cap applied
    expect(
      validateCouponRule(baseCoupon({ percentOff: 50, maxDiscountPaise: 5000 }), {
        planId: 'y',
        planPricePaise: 39900,
        channel: 'web',
      }).discountPaise,
    ).toBe(5000);
  });

  it('caps wallet redemption at 50% and computes inclusive GST accurately', () => {
    const b = computePassPrice({
      planPricePaise: 39900,
      discountPaise: 3990,
      walletBalancePaise: 50000,
      applyWallet: true,
      gstRatePercent: 18,
      taxInclusive: true,
    });
    expect(b.walletUsedPaise).toBe(17955); // floor(35910 * 0.5)
    expect(b.totalPaise).toBe(17955);
    expect(b.taxablePaise + b.taxPaise).toBe(b.totalPaise);
  });

  it('computes upgrade proration credit accurately', () => {
    const start = new Date('2026-01-01T00:00:00Z');
    const end = new Date('2026-01-11T00:00:00Z');
    const mid = new Date('2026-01-06T00:00:00Z');
    expect(calcProrationCredit(10000, start, end, mid)).toBe(5000);
    expect(calcProrationCredit(10000, start, end, new Date('2026-01-12T00:00:00Z'))).toBe(0);
  });
});
