export interface CouponRule {
  id: string;
  code: string;
  status: string;
  discountType: 'percent' | 'fixed';
  percentOff?: number | null;
  flatOffPaise?: number | null;
  maxDiscountPaise?: number | null;
  minOrderPaise: number;
  startsAt?: Date | string | null;
  expiresAt?: Date | string | null;
  maxUses?: number | null;
  usedCount: number;
  userLimit: number;
  userUsedCount: number;
  firstPurchaseOnly: boolean;
  isFirstPurchase: boolean;
  applicablePlanIds?: string[] | null;
  channels?: string[] | null;
}

export interface CouponValidationResult {
  valid: boolean;
  discountPaise: number;
  message: string;
}

export function formatRupees(paise: number): string {
  const value = (paise / 100).toFixed(2);
  return value.endsWith('.00') ? `₹${Math.round(paise / 100)}` : `₹${value}`;
}

export function calcDiscountPercent(originalPricePaise: number, pricePaise: number): number {
  if (originalPricePaise <= 0 || pricePaise >= originalPricePaise) return 0;
  return Math.floor(((originalPricePaise - pricePaise) / originalPricePaise) * 100);
}

/**
 * Validates a coupon in the exact SRS §4.3 order with exact user-facing messages.
 */
export function validateCouponRule(
  coupon: CouponRule | null,
  ctx: { planId: string; planPricePaise: number; channel: string; now?: Date },
): CouponValidationResult {
  const now = ctx.now ?? new Date();
  if (!coupon || coupon.status !== 'active') {
    return { valid: false, discountPaise: 0, message: 'This code is not valid' };
  }
  if (coupon.startsAt && new Date(coupon.startsAt).getTime() > now.getTime()) {
    return { valid: false, discountPaise: 0, message: 'This offer has not started' };
  }
  if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() < now.getTime()) {
    return { valid: false, discountPaise: 0, message: 'This coupon has expired' };
  }
  if (
    Array.isArray(coupon.channels) &&
    coupon.channels.length > 0 &&
    !coupon.channels.includes(ctx.channel)
  ) {
    return { valid: false, discountPaise: 0, message: 'Not valid on this platform' };
  }
  if (
    Array.isArray(coupon.applicablePlanIds) &&
    coupon.applicablePlanIds.length > 0 &&
    !coupon.applicablePlanIds.includes(ctx.planId)
  ) {
    return { valid: false, discountPaise: 0, message: 'Not valid for this plan' };
  }
  if (coupon.minOrderPaise > 0 && ctx.planPricePaise < coupon.minOrderPaise) {
    const missing = coupon.minOrderPaise - ctx.planPricePaise;
    return {
      valid: false,
      discountPaise: 0,
      message: `Add ${formatRupees(missing)} more to use this code`,
    };
  }
  if (coupon.firstPurchaseOnly && !coupon.isFirstPurchase) {
    return { valid: false, discountPaise: 0, message: 'For first purchase only' };
  }
  if (coupon.maxUses != null && coupon.usedCount >= coupon.maxUses) {
    return { valid: false, discountPaise: 0, message: 'Offer fully redeemed' };
  }
  if (coupon.userUsedCount >= coupon.userLimit) {
    return { valid: false, discountPaise: 0, message: 'You have already used this code' };
  }

  let discount = 0;
  if (coupon.discountType === 'percent' || (!coupon.flatOffPaise && coupon.percentOff)) {
    discount = Math.round((ctx.planPricePaise * Number(coupon.percentOff || 0)) / 100);
    if (coupon.maxDiscountPaise != null && coupon.maxDiscountPaise >= 0) {
      discount = Math.min(discount, coupon.maxDiscountPaise);
    }
  } else {
    discount = Number(coupon.flatOffPaise || 0);
  }
  discount = Math.max(0, Math.min(discount, ctx.planPricePaise));

  return {
    valid: true,
    discountPaise: discount,
    message: `${coupon.code} applied. You save ${formatRupees(discount)}`,
  };
}

export interface PriceBreakdown {
  subtotalPaise: number;
  discountPaise: number;
  prorationCreditPaise: number;
  walletUsedPaise: number;
  taxablePaise: number;
  taxPaise: number;
  totalPaise: number;
  gstRatePercent: number;
}

/**
 * Server-side price breakdown (all integer paise).
 * Wallet credit capped at 50% of post-discount amount (REF-005).
 */
export function computePassPrice(input: {
  planPricePaise: number;
  discountPaise?: number;
  prorationCreditPaise?: number;
  walletBalancePaise?: number;
  applyWallet?: boolean;
  gstRatePercent?: number;
  taxInclusive?: boolean;
}): PriceBreakdown {
  const subtotal = Math.max(0, Math.round(input.planPricePaise));
  const discount = Math.max(0, Math.min(subtotal, Math.round(input.discountPaise || 0)));
  const afterDiscount = subtotal - discount;
  const proration = Math.max(0, Math.min(afterDiscount, Math.round(input.prorationCreditPaise || 0)));
  const afterProration = afterDiscount - proration;

  let walletUsed = 0;
  if (input.applyWallet && (input.walletBalancePaise || 0) > 0 && afterProration > 0) {
    const cap = Math.floor(afterProration * 0.5);
    walletUsed = Math.min(cap, Math.round(input.walletBalancePaise || 0));
  }

  const netPaise = Math.max(0, afterProration - walletUsed);
  const gstRate = Math.max(0, input.gstRatePercent ?? 0);
  const inclusive = input.taxInclusive ?? true;

  let taxablePaise = netPaise;
  let taxPaise = 0;
  let totalPaise = netPaise;

  if (gstRate > 0 && netPaise > 0) {
    if (inclusive) {
      taxablePaise = Math.round((netPaise * 100) / (100 + gstRate));
      taxPaise = netPaise - taxablePaise;
      totalPaise = netPaise;
    } else {
      taxPaise = Math.round((netPaise * gstRate) / 100);
      totalPaise = netPaise + taxPaise;
    }
  }

  return {
    subtotalPaise: subtotal,
    discountPaise: discount,
    prorationCreditPaise: proration,
    walletUsedPaise: walletUsed,
    taxablePaise,
    taxPaise,
    totalPaise,
    gstRatePercent: gstRate,
  };
}

/**
 * Upgrade proration credit: unused value = paid * daysLeft / totalDays (SRS §4.5).
 */
export function calcProrationCredit(
  paidPaise: number,
  startsAt: Date,
  endsAt: Date,
  now = new Date(),
): number {
  const totalMs = endsAt.getTime() - startsAt.getTime();
  const leftMs = endsAt.getTime() - now.getTime();
  if (totalMs <= 0 || leftMs <= 0 || paidPaise <= 0) return 0;
  return Math.floor((paidPaise * Math.min(leftMs, totalMs)) / totalMs);
}
