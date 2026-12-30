import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { DbService } from '../../database/db.service';
import { AuthGuard, AuthUser, CurrentUser, Roles } from '../../common/auth';
import { EntitlementService } from '../../common/entitlement.service';

@Controller('admin/pass')
@UseGuards(AuthGuard)
@Roles('admin', 'super_admin')
export class PassAdminController {
  constructor(private db: DbService, private entitlements: EntitlementService) {}

  private audit(u: AuthUser, action: string, entity: string, entityId?: string, afterData?: any, beforeData?: any) {
    return this.db.query(
      `INSERT INTO audit_logs (actor_id, action, entity, entity_id, before_data, after_data)
       VALUES ($1,$2,$3,$4,$5::jsonb,$6::jsonb)`,
      [
        u.id,
        action,
        entity,
        entityId ?? null,
        beforeData ? JSON.stringify(beforeData) : null,
        afterData ? JSON.stringify(afterData) : null,
      ],
    );
  }

  @Get('overview')
  async overview() {
    const [stats] = await this.db.query(
      `SELECT
         (SELECT count(*)::int FROM subscriptions WHERE status = 'active' AND ends_at > now()) AS "activePasses",
         (SELECT count(*)::int FROM subscriptions WHERE status = 'expired' OR (status = 'active' AND ends_at <= now())) AS "expiredPasses",
         (SELECT count(*)::int FROM pass_orders WHERE status IN ('created','pending')) AS "pendingOrders",
         (SELECT count(*)::int FROM pass_orders WHERE status = 'failed') AS "failedOrders",
         (SELECT count(*)::int FROM pass_orders WHERE status = 'refunded') AS "refundedOrders",
         (SELECT coalesce(sum(total_paise), 0)::bigint FROM pass_orders WHERE status = 'paid') AS "totalRevenuePaise",
         (SELECT count(*)::int FROM pass_orders WHERE status = 'paid') AS "paidOrdersCount"`,
    );
    const renewals = await this.db.query(
      `WITH ranked AS (
         SELECT user_id, total_paise, row_number() OVER (PARTITION BY user_id ORDER BY created_at) AS rn
         FROM pass_orders WHERE status = 'paid'
       )
       SELECT count(*)::int AS "renewalCount", coalesce(sum(total_paise), 0)::bigint AS "renewalRevenuePaise"
       FROM ranked WHERE rn > 1`,
    );
    return {
      ...stats,
      totalRevenuePaise: Number(stats?.totalRevenuePaise || 0),
      renewalCount: Number(renewals[0]?.renewalCount || 0),
      renewalRevenuePaise: Number(renewals[0]?.renewalRevenuePaise || 0),
    };
  }

  @Get('benefits')
  listBenefits() {
    return this.db.query(`SELECT id, key, label, description, sort_order AS "sortOrder" FROM benefits ORDER BY sort_order ASC`);
  }

  @Get('plans')
  async listPlans() {
    const plans = await this.db.query(
      `SELECT p.id, p.slug, p.name, p.description, p.is_recommended AS "isRecommended",
              p.sort_order AS "sortOrder", p.status,
              pv.id AS "planVersionId", pv.version, pv.price_paise AS "pricePaise",
              pv.original_price_paise AS "originalPricePaise", pv.validity_days AS "validityDays",
              pv.device_limit AS "deviceLimit",
              (SELECT coalesce(json_agg(b.key ORDER BY b.sort_order), '[]'::json)
               FROM plan_benefits pb JOIN benefits b ON b.id = pb.benefit_id
               WHERE pb.plan_version_id = pv.id) AS "benefitKeys"
       FROM plans p
       JOIN plan_versions pv ON pv.plan_id = p.id AND pv.is_current = true
       WHERE p.deleted_at IS NULL
       ORDER BY p.sort_order ASC, p.created_at DESC`,
    );
    return plans;
  }

  @Post('plans')
  async createPlan(@Body() d: any, @CurrentUser() u: AuthUser) {
    if (!d.name?.trim()) throw new BadRequestException('Plan name is required');
    const pricePaise = Number(d.pricePaise || 0);
    const origPaise = Math.max(pricePaise, Number(d.originalPricePaise || pricePaise));
    if (pricePaise <= 0) throw new BadRequestException('pricePaise must be > 0');
    const validityDays = Number(d.validityDays || 30);
    const slug = (d.slug || `${d.name}-${Date.now()}`).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

    return this.db.tx(async (c) => {
      const { rows: [plan] } = await c.query(
        `INSERT INTO plans (slug, name, description, is_recommended, sort_order, status)
         VALUES ($1,$2,$3,$4,$5,$6) RETURNING id, slug, name, status`,
        [slug, d.name.trim(), d.description || '', Boolean(d.isRecommended), Number(d.sortOrder || 0), d.status || 'active'],
      );
      const { rows: [pv] } = await c.query(
        `INSERT INTO plan_versions (plan_id, version, price_paise, original_price_paise, validity_days, device_limit, is_current)
         VALUES ($1,1,$2,$3,$4,$5,true) RETURNING id`,
        [plan.id, pricePaise, origPaise, validityDays, Number(d.deviceLimit || 2)],
      );
      if (Array.isArray(d.benefitKeys) && d.benefitKeys.length) {
        const bRows = await c.query(`SELECT id FROM benefits WHERE key = ANY($1::text[])`, [d.benefitKeys]);
        for (const b of bRows.rows) {
          await c.query(`INSERT INTO plan_benefits (plan_version_id, benefit_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`, [pv.id, b.id]);
        }
      }
      await this.audit(u, 'pass_plan.create', 'plans', plan.id, d);
      return { ...plan, planVersionId: pv.id };
    });
  }

  @Patch('plans/:id')
  async updatePlan(@Param('id', ParseUUIDPipe) id: string, @Body() d: any, @CurrentUser() u: AuthUser) {
    return this.db.tx(async (c) => {
      const { rows: [plan] } = await c.query(`SELECT * FROM plans WHERE id = $1 AND deleted_at IS NULL`, [id]);
      if (!plan) throw new NotFoundException('Plan not found');

      await c.query(
        `UPDATE plans SET
           name = COALESCE($2, name),
           description = COALESCE($3, description),
           is_recommended = COALESCE($4, is_recommended),
           status = COALESCE($5, status),
           sort_order = COALESCE($6, sort_order),
           updated_at = now()
         WHERE id = $1`,
        [id, d.name ?? null, d.description ?? null, d.isRecommended ?? null, d.status ?? null, d.sortOrder != null ? Number(d.sortOrder) : null],
      );

      const { rows: [curPv] } = await c.query(
        `SELECT * FROM plan_versions WHERE plan_id = $1 AND is_current = true`,
        [id],
      );
      let pvId = curPv.id;

      if (d.pricePaise != null || d.originalPricePaise != null || d.validityDays != null) {
        const nextPrice = d.pricePaise != null ? Number(d.pricePaise) : Number(curPv.price_paise);
        const nextOrig = d.originalPricePaise != null ? Math.max(nextPrice, Number(d.originalPricePaise)) : Math.max(nextPrice, Number(curPv.original_price_paise));
        const nextDays = d.validityDays != null ? Number(d.validityDays) : Number(curPv.validity_days);

        await c.query(`UPDATE plan_versions SET is_current = false WHERE id = $1`, [curPv.id]);
        const { rows: [newPv] } = await c.query(
          `INSERT INTO plan_versions (plan_id, version, price_paise, original_price_paise, validity_days, device_limit, is_current)
           VALUES ($1,$2,$3,$4,$5,$6,true) RETURNING id`,
          [id, Number(curPv.version) + 1, nextPrice, nextOrig, nextDays, Number(d.deviceLimit || curPv.device_limit || 2)],
        );
        pvId = newPv.id;
        // Carry over existing benefits unless replaced
        if (!Array.isArray(d.benefitKeys)) {
          await c.query(
            `INSERT INTO plan_benefits (plan_version_id, benefit_id, quota)
             SELECT $1, benefit_id, quota FROM plan_benefits WHERE plan_version_id = $2`,
            [pvId, curPv.id],
          );
        }
      }

      if (Array.isArray(d.benefitKeys)) {
        await c.query(`DELETE FROM plan_benefits WHERE plan_version_id = $1`, [pvId]);
        if (d.benefitKeys.length) {
          const bRows = await c.query(`SELECT id FROM benefits WHERE key = ANY($1::text[])`, [d.benefitKeys]);
          for (const b of bRows.rows) {
            await c.query(`INSERT INTO plan_benefits (plan_version_id, benefit_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`, [pvId, b.id]);
          }
        }
      }

      await this.audit(u, 'pass_plan.update', 'plans', id, d, plan);
      return { ok: true, id, planVersionId: pvId };
    });
  }

  @Get('subscriptions')
  listSubscriptions(@Query('search') search?: string, @Query('status') status?: string) {
    return this.db.query(
      `SELECT s.id, s.user_id AS "userId", u.full_name AS "studentName", u.email, u.mobile,
              p.name AS "planName", pv.validity_days AS "validityDays",
              s.starts_at AS "startsAt", s.ends_at AS "endsAt",
              CASE
                WHEN s.status = 'refunded' THEN 'refunded'
                WHEN s.status = 'cancelled' AND s.ends_at <= now() THEN 'cancelled'
                WHEN s.status = 'active' AND s.ends_at > now() THEN 'active'
                ELSE 'expired'
              END AS "computedStatus",
              GREATEST(0, ceil(extract(epoch FROM (s.ends_at - now())) / 86400))::int AS "daysLeft",
              po.total_paise AS "amountPaise", po.status AS "paymentStatus",
              pp.provider_payment_id AS "transactionId", inv.number AS "invoiceNumber",
              s.created_at AS "createdAt"
       FROM subscriptions s
       JOIN users u ON u.id = s.user_id
       JOIN plan_versions pv ON pv.id = s.plan_version_id
       JOIN plans p ON p.id = pv.plan_id
       LEFT JOIN pass_orders po ON po.id = s.pass_order_id
       LEFT JOIN pass_payments pp ON pp.pass_order_id = s.pass_order_id
       LEFT JOIN invoices inv ON inv.pass_order_id = s.pass_order_id AND inv.type = 'invoice'
       WHERE ($1::text IS NULL OR u.full_name ILIKE '%' || $1 || '%' OR u.email ILIKE '%' || $1 || '%' OR u.mobile ILIKE '%' || $1 || '%')
         AND (
           $2::text IS NULL
           OR ($2 = 'active' AND s.status = 'active' AND s.ends_at > now())
           OR ($2 = 'expired' AND (s.status = 'expired' OR (s.status = 'active' AND s.ends_at <= now())))
           OR ($2 = 'cancelled' AND s.status = 'cancelled')
           OR ($2 = 'refunded' AND s.status = 'refunded')
         )
       ORDER BY s.ends_at DESC
       LIMIT 200`,
      [search?.trim() || null, status || null],
    );
  }

  /** Manually extend pass validity with mandatory reason & immutable audit log. */
  @Post('subscriptions/:id/extend')
  async extendValidity(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() d: { days: number; reason: string },
    @CurrentUser() u: AuthUser,
  ) {
    const days = Math.round(Number(d.days));
    if (!Number.isFinite(days) || days < 1 || days > 1095) {
      throw new BadRequestException('days must be between 1 and 1095');
    }
    if (!d.reason?.trim() || d.reason.trim().length < 3) {
      throw new BadRequestException('A reason is required for manual validity extension (audit trail)');
    }

    return this.db.tx(async (c) => {
      const { rows: [before] } = await c.query(`SELECT * FROM subscriptions WHERE id = $1 FOR UPDATE`, [id]);
      if (!before) throw new NotFoundException('Subscription not found');

      const baseMs = Math.max(Date.now(), new Date(before.ends_at).getTime());
      const newEnd = new Date(baseMs + days * 86400_000).toISOString();

      await c.query(
        `UPDATE subscriptions SET ends_at = $2, status = 'active', updated_at = now() WHERE id = $1`,
        [id, newEnd],
      );
      await c.query(
        `UPDATE entitlements SET ends_at = $2 WHERE source_type = 'subscription' AND source_id = $1`,
        [id, newEnd],
      );

      await this.audit(
        u,
        'subscription.manual_extend',
        'subscriptions',
        id,
        { addedDays: days, newEndsAt: newEnd, reason: d.reason.trim() },
        { previousEndsAt: before.ends_at, previousStatus: before.status },
      );

      return { ok: true, id, newEndsAt: newEnd };
    });
  }

  /** Admin-only complimentary / QA testing Pass grant (clearly tagged channel='admin_grant', no fake payment row). */
  @Post('subscriptions/grant')
  async grantPass(
    @Body() d: { emailOrMobile: string; planVersionId: string; days?: number; reason: string },
    @CurrentUser() admin: AuthUser,
  ) {
    const lookup = String(d.emailOrMobile || '').trim();
    if (!lookup) throw new BadRequestException('Student email or mobile is required');
    if (!d.planVersionId) throw new BadRequestException('Select a plan');
    if (!d.reason?.trim() || d.reason.trim().length < 3) {
      throw new BadRequestException('A reason is required for manual pass grant (audit log)');
    }

    return this.db.tx(async (c) => {
      const { rows: [user] } = await c.query(
        `SELECT id, full_name, email, mobile FROM users
         WHERE lower(email) = lower($1) OR mobile = $1
         LIMIT 1`,
        [lookup],
      );
      if (!user) throw new NotFoundException(`No user found for "${lookup}"`);

      const { rows: [pv] } = await c.query(
        `SELECT pv.id, pv.validity_days, p.name AS plan_name
         FROM plan_versions pv JOIN plans p ON p.id = pv.plan_id
         WHERE pv.id = $1`,
        [d.planVersionId],
      );
      if (!pv) throw new NotFoundException('Selected plan version not found');

      const days = d.days && Number(d.days) > 0 ? Math.min(1095, Math.round(Number(d.days))) : Number(pv.validity_days || 365);
      const start = new Date();
      const end = new Date(start.getTime() + days * 86_400_000);

      const { rows: [sub] } = await c.query(
        `INSERT INTO subscriptions (user_id, plan_version_id, pass_order_id, status, starts_at, ends_at, channel)
         VALUES ($1, $2, NULL, 'active', $3, $4, 'admin_grant')
         RETURNING id, starts_at AS "startsAt", ends_at AS "endsAt"`,
        [user.id, pv.id, start.toISOString(), end.toISOString()],
      );

      const { rows: benefitRows } = await c.query<{ key: string }>(
        `SELECT b.key FROM plan_benefits pb JOIN benefits b ON b.id = pb.benefit_id WHERE pb.plan_version_id = $1`,
        [pv.id],
      );
      const keys = benefitRows.length > 0
        ? benefitRows.map((b) => b.key)
        : ['tests.mock.all', 'practice.unlimited', 'pyp.access', 'notes.premium', 'coaching.premium'];

      await this.entitlements.grantEntitlements(c, {
        userId: user.id,
        keys,
        scope: { type: 'all' },
        startsAt: start,
        endsAt: end,
        sourceType: 'subscription',
        sourceId: sub.id,
      });

      await this.audit(
        admin,
        'subscription.admin_grant',
        'subscriptions',
        sub.id,
        { studentEmail: user.email, planName: pv.plan_name, days, endsAt: end.toISOString(), reason: d.reason.trim() },
      );

      return {
        ok: true,
        subscriptionId: sub.id,
        studentName: user.full_name,
        email: user.email,
        planName: pv.plan_name,
        days,
        startsAt: sub.startsAt,
        endsAt: sub.endsAt,
        channel: 'admin_grant',
      };
    });
  }

  @Get('coupons')
  listCoupons() {
    return this.db.query(
      `SELECT id, code, discount_type AS "discountType", percent_off AS "percentOff",
              flat_off_paise AS "flatOffPaise", max_discount_paise AS "maxDiscountPaise",
              min_order_paise AS "minOrderPaise", max_uses AS "maxUses", used_count AS "usedCount",
              user_limit AS "userLimit", expires_at AS "expiresAt", status, description
       FROM coupons ORDER BY created_at DESC`,
    );
  }

  @Post('coupons')
  async createCoupon(@Body() d: any, @CurrentUser() u: AuthUser) {
    if (!d.code?.trim()) throw new BadRequestException('Coupon code is required');
    const code = d.code.trim().toUpperCase();
    const type = d.discountType === 'fixed' ? 'fixed' : 'percent';
    const [row] = await this.db.query(
      `INSERT INTO coupons
       (code, discount_type, percent_off, flat_off_paise, max_discount_paise, min_order_paise,
        max_uses, user_limit, expires_at, status, description)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'active',$10)
       RETURNING id, code, status`,
      [
        code,
        type,
        type === 'percent' ? Number(d.percentOff || 10) : null,
        type === 'fixed' ? Number(d.flatOffPaise || 0) : null,
        d.maxDiscountPaise != null ? Number(d.maxDiscountPaise) : null,
        Number(d.minOrderPaise || 0),
        Number(d.maxUses || 1000),
        Number(d.userLimit || 1),
        d.expiresAt || null,
        d.description || '',
      ],
    );
    await this.audit(u, 'coupon.create', 'coupons', row.id, d);
    return row;
  }

  @Patch('coupons/:id')
  async toggleCoupon(@Param('id', ParseUUIDPipe) id: string, @Body() d: any, @CurrentUser() u: AuthUser) {
    const [row] = await this.db.query(
      `UPDATE coupons SET status = COALESCE($2, status), expires_at = COALESCE($3, expires_at)
       WHERE id = $1 RETURNING id, code, status`,
      [id, d.status ?? null, d.expiresAt ?? null],
    );
    if (!row) throw new NotFoundException('Coupon not found');
    await this.audit(u, 'coupon.update', 'coupons', id, row);
    return row;
  }

  @Get('reports')
  async reports() {
    const byPlan = await this.db.query(
      `SELECT p.name AS "planName",
              count(po.id) FILTER (WHERE po.status = 'paid')::int AS "paidCount",
              coalesce(sum(po.total_paise) FILTER (WHERE po.status = 'paid'), 0)::bigint AS "revenuePaise",
              count(po.id) FILTER (WHERE po.status = 'failed')::int AS "failedCount",
              count(po.id) FILTER (WHERE po.status = 'refunded')::int AS "refundedCount"
       FROM plans p
       LEFT JOIN plan_versions pv ON pv.plan_id = p.id
       LEFT JOIN pass_orders po ON po.plan_version_id = pv.id
       WHERE p.deleted_at IS NULL
       GROUP BY p.id, p.name
       ORDER BY "revenuePaise" DESC`,
    );
    const transactions = await this.db.query(
      `SELECT po.id AS "orderId", u.full_name AS "studentName", u.email, u.mobile,
              p.name AS "planName", po.total_paise AS "totalPaise", po.discount_paise AS "discountPaise",
              po.coupon_code AS "couponCode", po.status, pp.provider_payment_id AS "paymentId",
              inv.number AS "invoiceNumber", po.created_at AS "createdAt"
       FROM pass_orders po
       JOIN users u ON u.id = po.user_id
       JOIN plan_versions pv ON pv.id = po.plan_version_id
       JOIN plans p ON p.id = pv.plan_id
       LEFT JOIN pass_payments pp ON pp.pass_order_id = po.id
       LEFT JOIN invoices inv ON inv.pass_order_id = po.id AND inv.type = 'invoice'
       ORDER BY po.created_at DESC
       LIMIT 200`,
    );
    return {
      byPlan: byPlan.map((r) => ({ ...r, revenuePaise: Number(r.revenuePaise || 0) })),
      transactions,
    };
  }
}
