import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard, AuthUser, CurrentUser, Roles } from '../../common/auth';
import { computeRollingExpiry, getDefaultValiditySettings } from '../../common/validity';
import { DbService } from '../../database/db.service';

@Controller('test-series-market')
export class TestSeriesMarketplaceController {
  constructor(private db: DbService) {}

  @Get()
  listPublished() {
    return this.db.query(
      `SELECT ts.id, ts.title, ts.description, ts.original_price_paise AS "originalPricePaise",
              ts.discount_price_paise AS "discountPricePaise", ts.access_type AS "accessType",
              ts.validity_days AS "validityDays", ts.created_at AS "createdAt",
              COUNT(t.id)::int AS "testsCount"
       FROM test_series ts
       LEFT JOIN tests t ON t.series_id = ts.id
       WHERE ts.is_published = true
       GROUP BY ts.id
       ORDER BY ts.created_at DESC`,
    );
  }

  @Get('my/enrolled')
  @UseGuards(AuthGuard)
  myEnrolled(@CurrentUser() user: AuthUser) {
    return this.db.query(
      `SELECT ts.id, ts.title, ts.description, tse.enrollment_status AS "enrollmentStatus",
              tse.access_start_date AS "accessStartDate", tse.access_expiry_date AS "accessExpiryDate",
              COUNT(t.id)::int AS "testsCount"
       FROM test_series_enrollments tse
       JOIN test_series ts ON ts.id = tse.test_series_id
       LEFT JOIN tests t ON t.series_id = ts.id
       WHERE tse.student_id = $1 AND tse.enrollment_status = 'active'
         AND (tse.access_expiry_date IS NULL OR tse.access_expiry_date > now())
       GROUP BY ts.id, tse.enrollment_status, tse.access_start_date, tse.access_expiry_date
       ORDER BY tse.access_start_date DESC`,
      [user.id],
    );
  }

  @Get(':id')
  async getDetails(@Param('id') id: string) {
    const rows = await this.db.query(
      `SELECT id, title, description, original_price_paise AS "originalPricePaise",
              discount_price_paise AS "discountPricePaise", access_type AS "accessType",
              validity_days AS "validityDays", is_published AS "isPublished"
       FROM test_series WHERE id = $1`,
      [id],
    );
    const series = rows[0];
    if (!series) throw new NotFoundException('Test series not found');

    const tests = await this.db.query(
      `SELECT id, title, duration_min AS "durationMin", marks_per_question AS "marksPerQuestion",
              negative_marks AS "negativeMarks", access_type AS "accessType"
       FROM tests WHERE series_id = $1 ORDER BY created_at ASC`,
      [id],
    );
    return { ...series, tests };
  }

  @Post(':id/orders')
  @UseGuards(AuthGuard)
  async createOrder(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    const rows = await this.db.query(
      `SELECT id, title, original_price_paise, discount_price_paise, access_type, validity_days
       FROM test_series WHERE id = $1 AND is_published = true`,
      [id],
    );
    const series = rows[0];
    if (!series) throw new NotFoundException('Test series not found');

    const existing = await this.db.query(
      `SELECT 1 FROM test_series_enrollments
       WHERE student_id = $1 AND test_series_id = $2 AND enrollment_status = 'active'
         AND (access_expiry_date IS NULL OR access_expiry_date > now())`,
      [user.id, id],
    );
    if (existing.length > 0) return { alreadyEnrolled: true, testSeriesId: id };

    const original = Number(series.original_price_paise || 0);
    const finalAmt = Number(series.discount_price_paise || original);
    const discount = Math.max(0, original - finalAmt);

    const orderRows = await this.db.query(
      `INSERT INTO test_series_orders (student_id, test_series_id, original_amount_paise, discount_amount_paise, final_amount_paise, payment_status)
       VALUES ($1, $2, $3, $4, $5, 'created')
       RETURNING id, final_amount_paise AS "finalAmountPaise", payment_status AS "paymentStatus"`,
      [user.id, id, original, discount, finalAmt],
    );

    return { alreadyEnrolled: false, orderId: orderRows[0].id, finalAmountPaise: finalAmt, title: series.title };
  }

  @Post('mock/simulate')
  @UseGuards(AuthGuard)
  async simulateMock(
    @CurrentUser() user: AuthUser,
    @Body() body: { orderId: string; outcome: 'success' | 'failed' },
  ) {
    if (process.env.NODE_ENV === 'production' || (process.env.PAYMENT_MODE || 'mock') !== 'mock') {
      throw new ForbiddenException('Mock payment simulator is disabled');
    }

    const orderRows = await this.db.query(
      `SELECT o.id, o.student_id, o.test_series_id, o.payment_status, ts.validity_days
       FROM test_series_orders o
       JOIN test_series ts ON ts.id = o.test_series_id
       WHERE o.id = $1`,
      [body.orderId],
    );
    const order = orderRows[0];
    if (!order) throw new NotFoundException('Order not found');
    if (order.student_id !== user.id) throw new ForbiddenException('Access denied');
    if (order.payment_status === 'paid') return { ok: true, status: 'paid' };
    if (order.payment_status !== 'created') throw new BadRequestException('Order already processed');

    if (body.outcome === 'failed') {
      await this.db.query(`UPDATE test_series_orders SET payment_status = 'failed' WHERE id = $1`, [order.id]);
      return { ok: false, status: 'failed' };
    }

    await this.db.query(`UPDATE test_series_orders SET payment_status = 'paid' WHERE id = $1`, [order.id]);
    const settings = await getDefaultValiditySettings(this.db);
    const [existingEnr] = await this.db.query(
      `SELECT access_expiry_date FROM test_series_enrollments WHERE student_id = $1 AND test_series_id = $2`,
      [user.id, order.test_series_id],
    );
    const now = new Date();
    const { startsAt, expiresAt, validityDays } = computeRollingExpiry(
      now,
      order.validity_days && order.validity_days > 0 ? order.validity_days : settings.defaultValidityDays,
      existingEnr?.access_expiry_date,
      settings.renewalPolicy,
    );

    await this.db.query(
      `INSERT INTO test_series_enrollments (student_id, test_series_id, order_id, enrollment_status, access_start_date, access_expiry_date, access_source)
       VALUES ($1, $2, $3, 'active', $4, $5, 'purchase')
       ON CONFLICT (student_id, test_series_id) DO UPDATE
         SET enrollment_status = 'active',
             order_id = EXCLUDED.order_id,
             access_start_date = CASE WHEN test_series_enrollments.access_expiry_date > now() THEN test_series_enrollments.access_start_date ELSE EXCLUDED.access_start_date END,
             access_expiry_date = EXCLUDED.access_expiry_date`,
      [user.id, order.test_series_id, order.id, startsAt.toISOString(), expiresAt.toISOString()],
    );

    return {
      ok: true,
      status: 'paid',
      testSeriesId: order.test_series_id,
      validityDays,
      purchasedAt: now.toISOString(),
      activatedAt: startsAt.toISOString(),
      expiresAt: expiresAt.toISOString(),
    };
  }

  @Post('admin/create')
  @UseGuards(AuthGuard)
  @Roles('admin')
  async adminCreate(
    @CurrentUser() admin: AuthUser,
    @Body()
    body: {
      title: string;
      description?: string;
      originalPricePaise?: number;
      discountPricePaise?: number;
      accessType?: 'FREE' | 'PAID';
      validityDays?: number;
    },
  ) {
    const rows = await this.db.query(
      `INSERT INTO test_series (title, description, original_price_paise, discount_price_paise, access_type, validity_days, is_published, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, true, $7)
       RETURNING id, title, is_published AS "isPublished"`,
      [
        body.title,
        body.description || '',
        body.originalPricePaise || 0,
        body.discountPricePaise || body.originalPricePaise || 0,
        body.accessType || 'PAID',
        body.validityDays || 365,
        admin.id,
      ],
    );
    return rows[0];
  }

  @Get('admin/orders')
  @UseGuards(AuthGuard)
  @Roles('admin')
  adminOrders() {
    return this.db.query(
      `SELECT o.id AS "orderId", o.final_amount_paise AS "finalAmountPaise", o.payment_status AS "paymentStatus",
              o.created_at AS "createdAt", u.full_name AS "studentName", u.email AS "studentEmail",
              ts.title AS "testSeriesName"
       FROM test_series_orders o
       JOIN users u ON u.id = o.student_id
       JOIN test_series ts ON ts.id = o.test_series_id
       ORDER BY o.created_at DESC LIMIT 200`,
    );
  }
}
