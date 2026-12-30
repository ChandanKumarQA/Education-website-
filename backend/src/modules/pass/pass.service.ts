import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { createHash, randomUUID } from 'crypto';
import { PoolClient } from 'pg';
import { DbService } from '../../database/db.service';
import { EntitlementService } from '../../common/entitlement.service';
import { computeRollingExpiry } from '../../common/validity';
import { verifyCheckoutSignature, verifyWebhookSignature } from '../payments/razorpay';
import {
  calcDiscountPercent,
  calcProrationCredit,
  computePassPrice,
  validateCouponRule,
} from './pricing';

const hashCode = (code: string) =>
  createHash('sha256').update(code.trim().toUpperCase()).digest('hex');

@Injectable()
export class PassService {
  constructor(private db: DbService, private entitlements: EntitlementService) {}

  private razorpayConfigured(): boolean {
    return Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
  }

  private getGstRate(): number {
    const val = Number(process.env.GST_RATE_PERCENT ?? '18');
    return Number.isFinite(val) && val >= 0 ? val : 18;
  }

  private getRenewalMode(): 'immediate' | 'stack_after_expiry' {
    return process.env.PASS_RENEWAL_MODE === 'immediate' ? 'immediate' : 'stack_after_expiry';
  }

  async listPlans() {
    const plans = await this.db.query(
      `SELECT p.id, p.slug, p.name, p.description, p.is_recommended AS "isRecommended",
              p.sort_order AS "sortOrder", pv.id AS "planVersionId", pv.version,
              pv.price_paise AS "pricePaise", pv.original_price_paise AS "originalPricePaise",
              pv.validity_days AS "validityDays", pv.device_limit AS "deviceLimit",
              pv.allow_downloads AS "allowDownloads", pv.exam_scope AS "examScope",
              pv.apple_product_id AS "appleProductId", pv.google_product_id AS "googleProductId"
       FROM plans p
       JOIN plan_versions pv ON pv.plan_id = p.id AND pv.is_current = true
       WHERE p.status = 'active' AND p.deleted_at IS NULL
       ORDER BY p.sort_order ASC, pv.price_paise ASC`,
    );

    const benefits = await this.db.query(
      `SELECT pb.plan_version_id AS "planVersionId", b.key, b.label, b.description, pb.quota
       FROM plan_benefits pb
       JOIN benefits b ON b.id = pb.benefit_id
       ORDER BY b.sort_order ASC`,
    );

    const benefitMap = new Map<string, any[]>();
    for (const b of benefits) {
      const arr = benefitMap.get(b.planVersionId) || [];
      arr.push({ key: b.key, label: b.label, description: b.description, quota: b.quota });
      benefitMap.set(b.planVersionId, arr);
    }

    const allBenefits = await this.db.query(
      `SELECT key, label, description FROM benefits ORDER BY sort_order ASC`,
    );

    const renewalMode = this.getRenewalMode();
    return {
      gatewayConfigured: this.razorpayConfigured(),
      gstRatePercent: this.getGstRate(),
      taxInclusive: true,
      renewalRule: renewalMode,
      renewalRuleText:
        renewalMode === 'immediate'
          ? 'If renewed before expiry, the new plan validity starts immediately from payment confirmation.'
          : 'If renewed before expiry, the new validity stacks and starts automatically after your current pass expires.',
      benefits: allBenefits,
      plans: plans.map((p) => {
        const price = Number(p.pricePaise);
        const orig = Number(p.originalPricePaise);
        return {
          ...p,
          pricePaise: price,
          originalPricePaise: orig,
          discountPercent: calcDiscountPercent(orig, price),
          benefits: benefitMap.get(p.planVersionId) || [],
        };
      }),
    };
  }

  async getWalletBalance(userId: string): Promise<number> {
    const [row] = await this.db.query<{ balance: string }>(
      `SELECT COALESCE(SUM(amount_paise), 0)::bigint AS balance
       FROM wallet_ledger
       WHERE user_id = $1 AND (expires_at IS NULL OR expires_at > now())`,
      [userId],
    );
    return Math.max(0, Number(row?.balance || 0));
  }

  async getMyStatus(userId: string) {
    const [sub] = await this.db.query(
      `SELECT s.id, s.status, s.plan_version_id AS "planVersionId",
              s.starts_at AS "startsAt", s.ends_at AS "endsAt",
              s.grace_ends_at AS "graceEndsAt", s.auto_renew AS "autoRenew",
              s.channel, s.cancelled_at AS "cancelledAt", s.created_at AS "createdAt",
              p.id AS "planId", p.name AS "planName", pv.validity_days AS "validityDays",
              pv.price_paise AS "pricePaise", pv.original_price_paise AS "originalPricePaise",
              po.id AS "orderId", po.created_at AS "purchasedAt", po.total_paise AS "amountPaise",
              po.status AS "paymentStatus", pp.provider_payment_id AS "transactionId",
              inv.id AS "invoiceId", inv.number AS "invoiceNumber"
       FROM subscriptions s
       JOIN plan_versions pv ON pv.id = s.plan_version_id
       JOIN plans p ON p.id = pv.plan_id
       LEFT JOIN pass_orders po ON po.id = s.pass_order_id
       LEFT JOIN pass_payments pp ON pp.pass_order_id = s.pass_order_id
       LEFT JOIN invoices inv ON inv.pass_order_id = s.pass_order_id AND inv.type = 'invoice'
       WHERE s.user_id = $1
       ORDER BY s.ends_at DESC
       LIMIT 1`,
      [userId],
    );

    const [latestOrder] = await this.db.query(
      `SELECT po.id, po.total_paise AS "totalPaise", po.expires_at AS "expiresAt",
              po.status, po.created_at AS "createdAt", p.name AS "planName"
       FROM pass_orders po
       JOIN plan_versions pv ON pv.id = po.plan_version_id
       JOIN plans p ON p.id = pv.plan_id
       WHERE po.user_id = $1
       ORDER BY po.created_at DESC LIMIT 1`,
      [userId],
    );

    const pendingOrder =
      latestOrder &&
      ['created', 'pending'].includes(latestOrder.status) &&
      new Date(latestOrder.expiresAt).getTime() > Date.now()
        ? latestOrder
        : null;

    let planBenefits: any[] = [];
    if (sub?.planVersionId) {
      planBenefits = await this.db.query(
        `SELECT b.key, b.label, b.description, pb.quota
         FROM plan_benefits pb JOIN benefits b ON b.id = pb.benefit_id
         WHERE pb.plan_version_id = $1 ORDER BY b.sort_order ASC`,
        [sub.planVersionId],
      );
    }

    const history = await this.transactions(userId);
    const entitlements = await this.entitlements.getActiveEntitlements(userId);
    const walletBalancePaise = await this.getWalletBalance(userId);

    // Exact 7 status lifecycle mapped cleanly from real DB dates & payment records
    let state:
      | 'never'
      | 'pending'
      | 'active'
      | 'expiring'
      | 'expired'
      | 'cancelled'
      | 'payment_failed'
      | 'grace'
      | 'refunded' = 'never';
    let statusLabel:
      | 'Not Purchased'
      | 'Pending Payment'
      | 'Active'
      | 'Expired'
      | 'Cancelled'
      | 'Payment Failed'
      | 'Refunded' = 'Not Purchased';
    let daysLeft = 0;

    if (sub) {
      const now = Date.now();
      const endMs = new Date(sub.endsAt).getTime();
      const graceMs = sub.graceEndsAt ? new Date(sub.graceEndsAt).getTime() : 0;

      if (sub.status === 'refunded' || sub.paymentStatus === 'refunded') {
        state = 'refunded';
        statusLabel = 'Refunded';
      } else if (sub.status === 'cancelled' && endMs <= now) {
        state = 'cancelled';
        statusLabel = 'Cancelled';
      } else if (sub.status === 'grace' && graceMs > now) {
        state = 'grace';
        statusLabel = 'Active';
        daysLeft = Math.ceil((graceMs - now) / 86400_000);
      } else if (sub.status === 'active' && endMs > now) {
        daysLeft = Math.ceil((endMs - now) / 86400_000);
        state = daysLeft <= 7 ? 'expiring' : 'active';
        statusLabel = 'Active';
      } else if (pendingOrder) {
        state = 'pending';
        statusLabel = 'Pending Payment';
      } else {
        state = 'expired';
        statusLabel = 'Expired';
      }
    } else if (pendingOrder) {
      state = 'pending';
      statusLabel = 'Pending Payment';
    } else if (latestOrder?.status === 'failed') {
      state = 'payment_failed';
      statusLabel = 'Payment Failed';
    } else if (latestOrder?.status === 'refunded') {
      state = 'refunded';
      statusLabel = 'Refunded';
    }

    const renewalMode = this.getRenewalMode();
    return {
      state,
      statusLabel,
      daysLeft,
      subscription: sub
        ? {
            ...sub,
            amountPaise: Number(sub.amountPaise ?? sub.pricePaise ?? 0),
            pricePaise: Number(sub.pricePaise ?? 0),
            originalPricePaise: Number(sub.originalPricePaise ?? sub.pricePaise ?? 0),
            purchasedAt: sub.purchasedAt || sub.createdAt,
            paymentStatus: sub.paymentStatus || (sub.status === 'active' ? 'paid' : sub.status),
            transactionId: sub.transactionId || null,
            benefits: planBenefits,
          }
        : null,
      pendingOrder,
      latestOrder: latestOrder || null,
      history,
      entitlements,
      walletBalancePaise,
      gatewayConfigured: this.razorpayConfigured(),
      renewalRule: renewalMode,
      renewalRuleText:
        renewalMode === 'immediate'
          ? 'Renewal starts immediately after verified payment.'
          : sub && new Date(sub.endsAt).getTime() > Date.now()
          ? `Early renewal stacks automatically after your current pass expires (${new Date(sub.endsAt).toLocaleDateString('en-IN')}).`
          : 'New pass validity starts immediately upon verified payment.',
    };
  }

  private async loadPlanVersion(planVersionId: string) {
    const [pv] = await this.db.query(
      `SELECT pv.id, pv.plan_id AS "planId", pv.price_paise AS "pricePaise",
              pv.original_price_paise AS "originalPricePaise", pv.validity_days AS "validityDays",
              pv.exam_scope AS "examScope", p.name AS "planName", p.status
       FROM plan_versions pv
       JOIN plans p ON p.id = pv.plan_id
       WHERE pv.id = $1 AND p.deleted_at IS NULL`,
      [planVersionId],
    );
    if (!pv || pv.status !== 'active') throw new NotFoundException('Selected plan is unavailable');
    return pv;
  }

  async validateCouponForPlan(userId: string, code: string, planVersionId: string, channel = 'web') {
    const pv = await this.loadPlanVersion(planVersionId);
    const upper = code.trim().toUpperCase();
    const [cp] = await this.db.query(`SELECT * FROM coupons WHERE upper(code) = $1`, [upper]);
    if (!cp) return { valid: false, discountPaise: 0, message: 'This code is not valid', couponId: null as string | null, breakdown: null as any };

    const [used] = await this.db.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM coupon_redemptions
       WHERE coupon_id = $1 AND user_id = $2
         AND (state = 'used' OR (state = 'reserved' AND reserved_until > now()))`,
      [cp.id, userId],
    );
    const [activeReserved] = await this.db.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM coupon_redemptions
       WHERE coupon_id = $1 AND state = 'reserved' AND reserved_until > now()`,
      [cp.id],
    );
    const [priorPaid] = await this.db.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM pass_orders WHERE user_id = $1 AND status = 'paid'`,
      [userId],
    );

    const check = validateCouponRule(
      {
        id: cp.id,
        code: cp.code,
        status: cp.status || 'active',
        discountType: cp.discount_type || (cp.flat_off_paise ? 'fixed' : 'percent'),
        percentOff: cp.percent_off,
        flatOffPaise: cp.flat_off_paise ? Number(cp.flat_off_paise) : null,
        maxDiscountPaise: cp.max_discount_paise != null ? Number(cp.max_discount_paise) : null,
        minOrderPaise: Number(cp.min_order_paise || 0),
        startsAt: cp.starts_at,
        expiresAt: cp.expires_at,
        maxUses: cp.max_uses,
        usedCount: Number(cp.used_count || 0) + Number(activeReserved?.n || 0),
        userLimit: Number(cp.user_limit || 1),
        userUsedCount: Number(used?.n || 0),
        firstPurchaseOnly: Boolean(cp.first_purchase_only),
        isFirstPurchase: Number(priorPaid?.n || 0) === 0,
        applicablePlanIds: cp.applicable_plan_ids,
        channels: cp.channels,
      },
      { planId: pv.planId, planPricePaise: Number(pv.pricePaise), channel },
    );

    const price = computePassPrice({
      planPricePaise: Number(pv.pricePaise),
      discountPaise: check.discountPaise,
      gstRatePercent: this.getGstRate(),
      taxInclusive: true,
    });

    return { ...check, couponId: check.valid ? cp.id : null, breakdown: price };
  }

  async createOrder(
    userId: string,
    input: {
      planVersionId: string;
      couponCode?: string;
      applyWallet?: boolean;
      idempotencyKey?: string;
      channel?: string;
    },
  ) {
    const channel = input.channel || 'web';
    const idempotencyKey = (input.idempotencyKey || randomUUID()).slice(0, 128);

    const [existing] = await this.db.query(
      `SELECT id, total_paise AS "totalPaise", status, gateway_order_id AS "gatewayOrderId"
       FROM pass_orders WHERE user_id = $1 AND idempotency_key = $2`,
      [userId, idempotencyKey],
    );
    if (existing) return { order: existing, gatewayConfigured: this.razorpayConfigured(), idempotentReplay: true };

    const pv = await this.loadPlanVersion(input.planVersionId);
    let couponId: string | null = null;
    let couponCode: string | null = null;
    let discountPaise = 0;

    if (input.couponCode?.trim()) {
      const check = await this.validateCouponForPlan(userId, input.couponCode, pv.id, channel);
      if (!check.valid) throw new BadRequestException(check.message);
      couponId = check.couponId ?? null;
      couponCode = input.couponCode.trim().toUpperCase();
      discountPaise = check.discountPaise;
    }

    // Upgrade proration credit if upgrading to a higher-priced plan
    let prorationCreditPaise = 0;
    const [activeSub] = await this.db.query(
      `SELECT s.starts_at, s.ends_at, pv.price_paise
       FROM subscriptions s JOIN plan_versions pv ON pv.id = s.plan_version_id
       WHERE s.user_id = $1 AND s.status = 'active' AND s.ends_at > now()
       ORDER BY s.ends_at DESC LIMIT 1`,
      [userId],
    );
    if (activeSub && Number(pv.pricePaise) > Number(activeSub.price_paise)) {
      prorationCreditPaise = calcProrationCredit(
        Number(activeSub.price_paise),
        new Date(activeSub.starts_at),
        new Date(activeSub.ends_at),
      );
    }

    const walletBalancePaise = input.applyWallet ? await this.getWalletBalance(userId) : 0;
    const breakdown = computePassPrice({
      planPricePaise: Number(pv.pricePaise),
      discountPaise,
      prorationCreditPaise,
      walletBalancePaise,
      applyWallet: Boolean(input.applyWallet),
      gstRatePercent: this.getGstRate(),
      taxInclusive: true,
    });

    // Strict Rule #19: never fake payment success when gateway is unconfigured (unless truly 0 payable via coupon/wallet)
    if (breakdown.totalPaise > 0 && !this.razorpayConfigured()) {
      throw new ServiceUnavailableException({
        code: 'PAYMENT_GATEWAY_NOT_CONFIGURED',
        message:
          'Online payment gateway (Razorpay) is not configured yet. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in backend/.env to enable real checkout.',
      });
    }

    const order = await this.db.tx(async (c) => {
      const { rows: [o] } = await c.query(
        `INSERT INTO pass_orders
         (user_id, plan_version_id, coupon_id, coupon_code, idempotency_key, channel, status,
          subtotal_paise, discount_paise, wallet_used_paise, proration_credit_paise, tax_paise, total_paise, gateway)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
         RETURNING id, total_paise AS "totalPaise", status, expires_at AS "expiresAt"`,
        [
          userId,
          pv.id,
          couponId,
          couponCode,
          idempotencyKey,
          channel,
          breakdown.totalPaise === 0 ? 'paid' : 'created',
          breakdown.subtotalPaise,
          breakdown.discountPaise,
          breakdown.walletUsedPaise,
          breakdown.prorationCreditPaise,
          breakdown.taxPaise,
          breakdown.totalPaise,
          breakdown.totalPaise === 0 ? 'zero_payable' : 'razorpay',
        ],
      );

      if (couponId) {
        await c.query(
          `INSERT INTO coupon_redemptions (coupon_id, user_id, pass_order_id, state, discount_paise)
           VALUES ($1,$2,$3,$4,$5)`,
          [couponId, userId, o.id, breakdown.totalPaise === 0 ? 'used' : 'reserved', discountPaise],
        );
      }

      if (breakdown.totalPaise === 0) {
        await this.activateOrderInTx(c, o.id, userId, 'zero_payable', `zero_${o.id}`);
      }
      return o;
    });

    if (breakdown.totalPaise === 0) {
      return { order, breakdown, zeroPayableActivated: true, gatewayConfigured: true };
    }

    const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64');
    const r = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amount: breakdown.totalPaise,
        currency: 'INR',
        receipt: order.id,
      }),
    });
    if (!r.ok) {
      await this.releaseOrderResources(order.id, 'failed');
      throw new ServiceUnavailableException('Unable to create order with payment gateway');
    }
    const rzp = (await r.json()) as { id: string };
    await this.db.query(`UPDATE pass_orders SET gateway_order_id = $1, status = 'pending', updated_at = now() WHERE id = $2`, [
      rzp.id,
      order.id,
    ]);

    return {
      order: { ...order, gatewayOrderId: rzp.id, status: 'pending' },
      razorpayKeyId: process.env.RAZORPAY_KEY_ID,
      breakdown,
      gatewayConfigured: true,
    };
  }

  private async releaseOrderResources(orderId: string, newStatus: 'failed' | 'expired') {
    await this.db.tx(async (c) => {
      await c.query(`UPDATE pass_orders SET status = $2, updated_at = now() WHERE id = $1 AND status IN ('created','pending')`, [
        orderId,
        newStatus,
      ]);
      await c.query(
        `UPDATE coupon_redemptions SET state = 'released', updated_at = now()
         WHERE pass_order_id = $1 AND state = 'reserved'`,
        [orderId],
      );
    });
  }

  private async activateOrderInTx(
    c: PoolClient,
    orderId: string,
    userId: string,
    provider: string,
    providerPaymentId: string,
    raw?: any,
  ) {
    const { rows: [o] } = await c.query(
      `SELECT po.*, pv.validity_days, pv.exam_scope
       FROM pass_orders po
       JOIN plan_versions pv ON pv.id = po.plan_version_id
       WHERE po.id = $1 FOR UPDATE OF po`,
      [orderId],
    );
    if (!o) return;

    await c.query(
      `INSERT INTO pass_payments (pass_order_id, provider, provider_order_id, provider_payment_id, amount_paise, status, raw)
       VALUES ($1,$2,$3,$4,$5,'captured',$6)
       ON CONFLICT (provider, provider_payment_id) DO NOTHING`,
      [orderId, provider, o.gateway_order_id, providerPaymentId, o.total_paise, raw ? JSON.stringify(raw) : null],
    );

    if (o.wallet_used_paise > 0) {
      await c.query(
        `INSERT INTO wallet_ledger (user_id, amount_paise, reason, ref_type, ref_id)
         VALUES ($1, $2, 'Pass checkout redemption', 'pass_order', $3)`,
        [userId, -Math.abs(Number(o.wallet_used_paise)), orderId],
      );
    }

    if (o.coupon_id) {
      await c.query(
        `UPDATE coupon_redemptions SET state = 'used', updated_at = now() WHERE pass_order_id = $1`,
        [orderId],
      );
      await c.query(`UPDATE coupons SET used_count = used_count + 1 WHERE id = $1`, [o.coupon_id]);
    }

    await c.query(`UPDATE pass_orders SET status = 'paid', updated_at = now() WHERE id = $1`, [orderId]);

    // Respect configured renewal rule with exact validityDays × 24h UTC calculation
    const now = new Date();
    const { rows: [currentSub] } = await c.query(
      `SELECT ends_at FROM subscriptions
       WHERE user_id = $1 AND status = 'active' AND ends_at > now()
       ORDER BY ends_at DESC LIMIT 1`,
      [userId],
    );
    const { startsAt: start, expiresAt: end } = computeRollingExpiry(
      now,
      Number(o.validity_days),
      currentSub?.ends_at || null,
      this.getRenewalMode(),
    );

    const { rows: [sub] } = await c.query(
      `INSERT INTO subscriptions (user_id, plan_version_id, pass_order_id, status, starts_at, ends_at, channel)
       VALUES ($1,$2,$3,'active',$4,$5,$6) RETURNING id`,
      [userId, o.plan_version_id, orderId, start.toISOString(), end.toISOString(), o.channel],
    );

    const { rows: benefitRows } = await c.query<{ key: string }>(
      `SELECT b.key FROM plan_benefits pb JOIN benefits b ON b.id = pb.benefit_id WHERE pb.plan_version_id = $1`,
      [o.plan_version_id],
    );
    const keys = benefitRows.length ? benefitRows.map((b) => b.key) : ['mock.unlimited', 'pyp', 'notes', 'practice.unlimited', 'livetest.unlimited'];
    await this.entitlements.grantEntitlements(c, {
      userId,
      keys,
      scope: o.exam_scope || { type: 'all' },
      startsAt: new Date(),
      endsAt: end,
      sourceType: 'subscription',
      sourceId: sub.id,
    });

    // Sequential invoice number PA-YYYYMM-NNNNNN
    const { rows: [seq] } = await c.query<{ n: string }>(`SELECT nextval('invoice_number_seq')::text AS n`);
    const ym = new Date().toISOString().slice(0, 7).replace('-', '');
    const invNo = `PA-${ym}-${seq.n.padStart(6, '0')}`;
    await c.query(
      `INSERT INTO invoices (pass_order_id, user_id, number, type, subtotal_paise, discount_paise, tax_paise, total_paise)
       VALUES ($1,$2,$3,'invoice',$4,$5,$6,$7)
       ON CONFLICT DO NOTHING`,
      [orderId, userId, invNo, o.subtotal_paise, o.discount_paise, o.tax_paise, o.total_paise],
    );

    // Qualify referral if first paid order
    await c.query(
      `UPDATE referrals
       SET status = 'qualified',
           reward_paise = $2,
           hold_until = now() + interval '7 days'
       WHERE referee_id = $1 AND status = 'signed_up'`,
      [userId, Number(process.env.REFERRAL_REWARD_PAISE || 5000)],
    );
  }

  async verifyRazorpayCheckout(
    userId: string,
    body: { orderId: string; razorpayOrderId: string; razorpayPaymentId: string; razorpaySignature: string },
  ) {
    if (!this.razorpayConfigured()) {
      throw new ServiceUnavailableException('Razorpay credentials are not configured');
    }
    const ok = verifyCheckoutSignature(
      body.razorpayOrderId,
      body.razorpayPaymentId,
      body.razorpaySignature,
      process.env.RAZORPAY_KEY_SECRET!,
    );
    if (!ok) throw new BadRequestException('Payment signature verification failed');

    const [o] = await this.db.query(
      `SELECT id, user_id, status, gateway_order_id FROM pass_orders WHERE id = $1`,
      [body.orderId],
    );
    if (!o || o.user_id !== userId) throw new NotFoundException('Order not found');
    if (o.gateway_order_id !== body.razorpayOrderId) throw new BadRequestException('Order ID mismatch');
    if (o.status === 'paid') return { ok: true, status: 'paid', alreadyProcessed: true };

    await this.db.tx((c) => this.activateOrderInTx(c, o.id, userId, 'razorpay', body.razorpayPaymentId, body));
    return { ok: true, status: 'paid' };
  }

  async handleRazorpayWebhook(rawBody: string, signature: string, eventId: string, payload: any) {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!secret) throw new ServiceUnavailableException('RAZORPAY_WEBHOOK_SECRET not configured');
    if (!signature || !verifyWebhookSignature(rawBody, signature, secret)) {
      throw new ForbiddenException('Invalid webhook signature');
    }

    const inserted = await this.db.query(
      `INSERT INTO payment_webhook_events (event_id, event_type, payload)
       VALUES ($1, $2, $3::jsonb)
       ON CONFLICT (event_id) DO NOTHING RETURNING id`,
      [eventId, payload?.event || 'unknown', JSON.stringify(payload)],
    );
    if (!inserted.length) return { ok: true, duplicate: true };

    const eventType = payload?.event;
    const entity = payload?.payload?.payment?.entity;
    if (eventType === 'payment.captured' && entity?.order_id) {
      const [o] = await this.db.query(`SELECT id, user_id, status FROM pass_orders WHERE gateway_order_id = $1`, [
        entity.order_id,
      ]);
      if (o && o.status !== 'paid') {
        await this.db.tx((c) => this.activateOrderInTx(c, o.id, o.user_id, 'razorpay', entity.id, payload));
      }
    } else if (eventType === 'payment.failed' && entity?.order_id) {
      const [o] = await this.db.query(`SELECT id FROM pass_orders WHERE gateway_order_id = $1`, [entity.order_id]);
      if (o) await this.releaseOrderResources(o.id, 'failed');
    }

    return { ok: true };
  }

  async verifyStoreReceipt(provider: 'apple' | 'google') {
    const configured =
      provider === 'apple'
        ? Boolean(process.env.APPLE_IAP_ISSUER_ID && process.env.APPLE_IAP_PRIVATE_KEY)
        : Boolean(process.env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON && process.env.GOOGLE_PLAY_PACKAGE_NAME);
    if (!configured) {
      throw new ServiceUnavailableException(
        `${provider === 'apple' ? 'Apple StoreKit 2' : 'Google Play Billing'} server verification credentials are not configured.`,
      );
    }
    throw new ServiceUnavailableException(
      `${provider === 'apple' ? 'Apple' : 'Google'} receipt verification hook requires live store sandbox credentials.`,
    );
  }

  async transactions(userId: string) {
    return this.db.query(
      `SELECT po.id AS "orderId", po.status, po.subtotal_paise AS "subtotalPaise",
              po.discount_paise AS "discountPaise", po.wallet_used_paise AS "walletUsedPaise",
              po.tax_paise AS "taxPaise", po.total_paise AS "totalPaise", po.channel,
              po.coupon_code AS "couponCode", po.created_at AS "createdAt",
              p.name AS "planName", pp.provider_payment_id AS "paymentId",
              inv.id AS "invoiceId", inv.number AS "invoiceNumber"
       FROM pass_orders po
       JOIN plan_versions pv ON pv.id = po.plan_version_id
       JOIN plans p ON p.id = pv.plan_id
       LEFT JOIN pass_payments pp ON pp.pass_order_id = po.id
       LEFT JOIN invoices inv ON inv.pass_order_id = po.id AND inv.type = 'invoice'
       WHERE po.user_id = $1
       ORDER BY po.created_at DESC
       LIMIT 100`,
      [userId],
    );
  }

  async getInvoice(userId: string, role: string, invoiceId: string) {
    const [inv] = await this.db.query(
      `SELECT inv.*, u.full_name AS "studentName", u.email AS "studentEmail",
              p.name AS "planName", po.coupon_code AS "couponCode", po.channel
       FROM invoices inv
       JOIN users u ON u.id = inv.user_id
       JOIN pass_orders po ON po.id = inv.pass_order_id
       JOIN plan_versions pv ON pv.id = po.plan_version_id
       JOIN plans p ON p.id = pv.plan_id
       WHERE inv.id = $1`,
      [invoiceId],
    );
    if (!inv) throw new NotFoundException('Invoice not found');
    if (inv.user_id !== userId && role !== 'admin' && role !== 'super_admin') {
      throw new ForbiddenException();
    }
    return inv;
  }

  async cancelAutoRenew(userId: string) {
    await this.db.query(
      `UPDATE subscriptions SET auto_renew = false, cancelled_at = now(), updated_at = now()
       WHERE user_id = $1 AND status = 'active'`,
      [userId],
    );
    return { ok: true, message: 'Auto-renewal stopped. Access continues until the end date.' };
  }

  async requestRefund(userId: string, orderId: string, reason: string) {
    const [pay] = await this.db.query(
      `SELECT pp.id AS "paymentId", pp.amount_paise AS "amountPaise", po.user_id AS "userId", po.status
       FROM pass_payments pp JOIN pass_orders po ON po.id = pp.pass_order_id
       WHERE po.id = $1 AND po.user_id = $2`,
      [orderId, userId],
    );
    if (!pay) throw new NotFoundException('Paid order not found');
    const [row] = await this.db.query(
      `INSERT INTO pass_refunds (pass_payment_id, pass_order_id, user_id, amount_paise, reason, status, requested_by)
       VALUES ($1,$2,$3,$4,$5,'requested',$3) RETURNING id, status`,
      [pay.paymentId, orderId, userId, pay.amountPaise, reason],
    );
    return row;
  }

  // Activation codes (ACT-001..ACT-005)
  private async checkActivationRateLimit(userId: string) {
    const [fails] = await this.db.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM activation_attempts
       WHERE user_id = $1 AND NOT succeeded AND created_at > now() - interval '1 hour'`,
      [userId],
    );
    if ((fails?.n ?? 0) >= 5) {
      throw new ForbiddenException('Too many invalid activation attempts. Try again in an hour.');
    }
  }

  async previewActivationCode(userId: string, rawCode: string) {
    await this.checkActivationRateLimit(userId);
    const [ac] = await this.db.query(
      `SELECT id, product_name AS "productName", validity_days AS "validityDays",
              max_uses AS "maxUses", used_count AS "usedCount", expires_at AS "expiresAt",
              is_active AS "isActive", is_stackable AS "isStackable"
       FROM activation_codes WHERE code_hash = $1`,
      [hashCode(rawCode)],
    );
    if (!ac || !ac.isActive) {
      await this.db.query(`INSERT INTO activation_attempts (user_id, succeeded) VALUES ($1, false)`, [userId]);
      throw new BadRequestException('Invalid activation code');
    }
    if (ac.expiresAt && new Date(ac.expiresAt).getTime() < Date.now()) {
      throw new BadRequestException('This activation code has expired');
    }
    if (ac.usedCount >= ac.maxUses) {
      throw new BadRequestException('This activation code has already been used');
    }
    return ac;
  }

  async redeemActivationCode(userId: string, rawCode: string) {
    await this.checkActivationRateLimit(userId);
    const code = rawCode.trim().toUpperCase();
    const h = hashCode(code);
    const masked = `${code.slice(0, 4)}-****-${code.slice(-4)}`;

    return this.db.tx(async (c) => {
      const { rows: [ac] } = await c.query(
        `SELECT * FROM activation_codes WHERE code_hash = $1 FOR UPDATE`,
        [h],
      );
      if (!ac || !ac.is_active) {
        await c.query(`INSERT INTO activation_attempts (user_id, succeeded) VALUES ($1, false)`, [userId]);
        throw new BadRequestException('Invalid activation code');
      }
      if (ac.expires_at && new Date(ac.expires_at).getTime() < Date.now()) {
        throw new BadRequestException('This activation code has expired');
      }
      if (ac.used_count >= ac.max_uses) {
        throw new BadRequestException('This activation code has already been used');
      }
      const already = await c.query(`SELECT 1 FROM activations WHERE code_id = $1 AND user_id = $2`, [ac.id, userId]);
      if (already.rowCount) {
        throw new BadRequestException('You have already redeemed this code');
      }

      const end = new Date(Date.now() + Number(ac.validity_days) * 86400_000);
      await c.query(`UPDATE activation_codes SET used_count = used_count + 1 WHERE id = $1`, [ac.id]);
      await c.query(
        `INSERT INTO activations (code_id, user_id, code_masked, product_name, expires_at)
         VALUES ($1,$2,$3,$4,$5)`,
        [ac.id, userId, masked, ac.product_name, end.toISOString()],
      );
      await c.query(`INSERT INTO activation_attempts (user_id, succeeded) VALUES ($1, true)`, [userId]);
      await this.entitlements.grantEntitlements(c, {
        userId,
        keys: ['mock.unlimited', 'pyp', 'notes', 'practice.unlimited', 'livetest.unlimited'],
        scope: { type: 'all' },
        startsAt: new Date(),
        endsAt: end,
        sourceType: 'activation_code',
        sourceId: ac.id,
      });

      return { ok: true, productName: ac.product_name, expiresAt: end.toISOString() };
    });
  }

  activationHistory(userId: string) {
    return this.db.query(
      `SELECT id, code_masked AS "codeMasked", product_name AS "productName",
              expires_at AS "expiresAt", created_at AS "createdAt"
       FROM activations WHERE user_id = $1 ORDER BY created_at DESC`,
      [userId],
    );
  }
}
