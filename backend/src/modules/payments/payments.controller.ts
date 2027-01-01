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
import { AuthGuard, AuthUser, CurrentUser } from '../../common/auth';
import { computeRollingExpiry, getDefaultValiditySettings } from '../../common/validity';
import { DbService } from '../../database/db.service';
import { getPaymentProvider } from './payment-provider';

@Controller('payments')
export class PaymentsController {
  constructor(private db: DbService) {}

  @Post('orders')
  @UseGuards(AuthGuard)
  async createOrder(
    @CurrentUser() user: AuthUser,
    @Body() body: { courseId: string; couponCode?: string },
  ) {
    const courseRows = await this.db.query(
      `SELECT id, title, description, price_paise AS "pricePaise", validity_days AS "validityDays"
       FROM courses WHERE id = $1 AND is_published = true`,
      [body.courseId],
    );
    const course = courseRows[0];
    if (!course) throw new NotFoundException('Course not found');

    // Prevent duplicate enrollment
    const enrolled = await this.db.query(
      `SELECT 1 FROM course_enrollments
       WHERE user_id = $1 AND course_id = $2 AND enrollment_status = 'active'
         AND (access_expiry_date IS NULL OR access_expiry_date > now())`,
      [user.id, course.id],
    );
    if (enrolled.length > 0) {
      return { alreadyEnrolled: true, courseId: course.id };
    }

    const originalPaise = Number(course.pricePaise || 0);
    let discountPaise = 0;
    let couponId: string | null = null;

    if (body.couponCode) {
      const cpRows = await this.db.query(
        `SELECT id, percent_off, flat_off_paise FROM coupons
         WHERE code = $1 AND (expires_at IS NULL OR expires_at > now())`,
        [body.couponCode.trim().toUpperCase()],
      );
      const cp = cpRows[0];
      if (cp) {
        couponId = cp.id;
        if (cp.percent_off) discountPaise = Math.round((originalPaise * cp.percent_off) / 100);
        else if (cp.flat_off_paise) discountPaise = Math.min(originalPaise, cp.flat_off_paise);
      }
    }

    const finalPaise = Math.max(0, originalPaise - discountPaise);

    // Free course (or 100%-discount coupon): enroll immediately — no payment order / gateway needed.
    if (finalPaise === 0) {
      const settings = await getDefaultValiditySettings(this.db);
      const [existingEnr] = await this.db.query(
        `SELECT access_expiry_date FROM course_enrollments WHERE user_id = $1 AND course_id = $2`,
        [user.id, course.id],
      );
      const now = new Date();
      const { startsAt, expiresAt, validityDays } = computeRollingExpiry(
        now,
        course.validityDays && course.validityDays > 0 ? course.validityDays : settings.defaultValidityDays,
        existingEnr?.access_expiry_date,
        settings.renewalPolicy,
      );
      const accessSource = originalPaise === 0 ? 'free' : 'coupon_free';
      await this.db.query(
        `INSERT INTO course_enrollments (user_id, course_id, enrollment_status, access_start_date, access_expiry_date, access_source)
         VALUES ($1, $2, 'active', $3, $4, $5)
         ON CONFLICT (user_id, course_id) DO UPDATE
           SET enrollment_status = 'active',
               access_start_date = CASE WHEN course_enrollments.access_expiry_date > now() THEN course_enrollments.access_start_date ELSE EXCLUDED.access_start_date END,
               access_expiry_date = EXCLUDED.access_expiry_date,
               access_source = EXCLUDED.access_source`,
        [user.id, course.id, startsAt.toISOString(), expiresAt.toISOString(), accessSource],
      );
      return {
        alreadyEnrolled: false,
        enrolled: true,
        freeEnrollment: true,
        amountPaise: 0,
        originalPricePaise: originalPaise,
        discountPaise,
        courseId: course.id,
        courseTitle: course.title,
        validityDays,
        expiresAt: expiresAt.toISOString(),
      };
    }

    const orderRows = await this.db.query(
      `INSERT INTO orders (user_id, course_id, coupon_id, original_amount_paise, discount_paise, amount_paise, status)
       VALUES ($1, $2, $3, $4, $5, $6, 'created')
       RETURNING id, amount_paise AS "amountPaise", status, created_at AS "createdAt"`,
      [user.id, course.id, couponId, originalPaise, discountPaise, finalPaise],
    );
    const order = orderRows[0];

    const provider = getPaymentProvider();
    const { providerOrderId } = await provider.createOrder({
      orderId: order.id,
      amountPaise: finalPaise,
      currency: 'INR',
    });

    await this.db.query(`UPDATE orders SET razorpay_order_id = $1 WHERE id = $2`, [
      providerOrderId,
      order.id,
    ]);

    return {
      alreadyEnrolled: false,
      orderId: order.id,
      providerOrderId,
      paymentMode: provider.name,
      amountPaise: finalPaise,
      originalPricePaise: originalPaise,
      discountPaise,
      courseTitle: course.title,
      courseId: course.id,
    };
  }

  @Get('orders/:id')
  @UseGuards(AuthGuard)
  async getOrder(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    const rows = await this.db.query(
      `SELECT
         o.id AS "orderId",
         o.user_id AS "userId",
         o.course_id AS "courseId",
         o.amount_paise AS "amountPaise",
         o.original_amount_paise AS "originalPricePaise",
         o.discount_paise AS "discountPaise",
         o.status,
         o.razorpay_order_id AS "providerOrderId",
         o.created_at AS "createdAt",
         c.title AS "courseTitle",
         p.razorpay_payment_id AS "transactionId",
         p.created_at AS "paidAt"
       FROM orders o
       JOIN courses c ON c.id = o.course_id
       LEFT JOIN payments p ON p.order_id = o.id
       WHERE o.id = $1`,
      [id],
    );
    const order = rows[0];
    if (!order) throw new NotFoundException('Order not found');
    if (order.userId !== user.id && user.role !== 'admin') {
      throw new ForbiddenException('Access denied to this order');
    }
    return order;
  }

  @Post('mock/simulate')
  @UseGuards(AuthGuard)
  async simulateMockPayment(
    @CurrentUser() user: AuthUser,
    @Body() body: { orderId: string; outcome: 'success' | 'failed'; reason?: string },
  ) {
    if (process.env.NODE_ENV === 'production' || (process.env.PAYMENT_MODE || 'mock') !== 'mock') {
      throw new ForbiddenException('Mock payment simulator is disabled');
    }

    const orderRows = await this.db.query(
      `SELECT o.id, o.user_id, o.course_id, o.amount_paise, o.status, c.validity_days, c.title
       FROM orders o
       JOIN courses c ON c.id = o.course_id
       WHERE o.id = $1`,
      [body.orderId],
    );
    const order = orderRows[0];
    if (!order) throw new NotFoundException('Order not found');
    if (order.user_id !== user.id) throw new ForbiddenException('Order does not belong to you');
    if (order.status === 'paid') {
      return { ok: true, status: 'paid', orderId: order.id, courseId: order.course_id };
    }
    if (order.status !== 'created') {
      throw new BadRequestException(`Order is already ${order.status}`);
    }

    const txnId = `mock_pay_${order.id.slice(0, 8)}_${Date.now().toString(36)}`;

    if (body.outcome === 'failed') {
      await this.db.query(`UPDATE orders SET status = 'failed', updated_at = now() WHERE id = $1`, [
        order.id,
      ]);
      await this.db.query(
        `INSERT INTO payments (order_id, razorpay_payment_id, amount_paise, status, payment_gateway, payment_method, raw)
         VALUES ($1, $2, $3, 'failed', 'mock', 'UPI QR (Demo)', $4)
         ON CONFLICT (razorpay_payment_id) DO NOTHING`,
        [order.id, txnId, order.amount_paise, JSON.stringify({ reason: body.reason || 'Simulated failure' })],
      );
      return { ok: false, status: 'failed', orderId: order.id, reason: body.reason || 'Payment declined (Simulated)' };
    }

    // Success: mark order paid, record payment, create enrollment idempotently
    await this.db.query(`UPDATE orders SET status = 'paid', updated_at = now() WHERE id = $1`, [order.id]);
    const payRows = await this.db.query(
      `INSERT INTO payments (order_id, razorpay_payment_id, amount_paise, status, payment_gateway, payment_method, raw)
       VALUES ($1, $2, $3, 'captured', 'mock', 'UPI QR (Demo)', $4)
       ON CONFLICT (razorpay_payment_id) DO NOTHING
       RETURNING id`,
      [order.id, txnId, order.amount_paise, JSON.stringify({ simulated: true })],
    );
    const paymentId = payRows[0]?.id || null;

    const settings = await getDefaultValiditySettings(this.db);
    const [existingEnr] = await this.db.query(
      `SELECT access_expiry_date FROM course_enrollments WHERE user_id = $1 AND course_id = $2`,
      [user.id, order.course_id],
    );
    const now = new Date();
    const { startsAt, expiresAt, validityDays } = computeRollingExpiry(
      now,
      order.validity_days && order.validity_days > 0 ? order.validity_days : settings.defaultValidityDays,
      existingEnr?.access_expiry_date,
      settings.renewalPolicy,
    );

    await this.db.query(
      `INSERT INTO course_enrollments (user_id, course_id, order_id, payment_id, enrollment_status, access_start_date, access_expiry_date, access_source)
       VALUES ($1, $2, $3, $4, 'active', $5, $6, 'purchase')
       ON CONFLICT (user_id, course_id) DO UPDATE
         SET enrollment_status = 'active',
             order_id = EXCLUDED.order_id,
             payment_id = EXCLUDED.payment_id,
             access_start_date = CASE WHEN course_enrollments.access_expiry_date > now() THEN course_enrollments.access_start_date ELSE EXCLUDED.access_start_date END,
             access_expiry_date = EXCLUDED.access_expiry_date`,
      [user.id, order.course_id, order.id, paymentId, startsAt.toISOString(), expiresAt.toISOString()],
    );

    return {
      ok: true,
      status: 'paid',
      orderId: order.id,
      transactionId: txnId,
      courseId: order.course_id,
      courseTitle: order.title,
      amountPaise: order.amount_paise,
      validityDays,
      purchasedAt: now.toISOString(),
      activatedAt: startsAt.toISOString(),
      expiresAt: expiresAt.toISOString(),
    };
  }

  @Get('my-purchases')
  @UseGuards(AuthGuard)
  async myPurchases(@CurrentUser() user: AuthUser) {
    return this.db.query(
      `SELECT
         o.id AS "orderId",
         o.amount_paise AS "amountPaise",
         o.status AS "paymentStatus",
         o.created_at AS "orderDate",
         c.id AS "courseId",
         c.title AS "courseTitle",
         p.razorpay_payment_id AS "transactionId",
         CASE WHEN ce.user_id IS NOT NULL AND ce.enrollment_status = 'active' THEN 'Active' ELSE 'Inactive' END AS "enrollmentStatus"
       FROM orders o
       JOIN courses c ON c.id = o.course_id
       LEFT JOIN payments p ON p.order_id = o.id
       LEFT JOIN course_enrollments ce ON ce.user_id = o.user_id AND ce.course_id = o.course_id
       WHERE o.user_id = $1
       ORDER BY o.created_at DESC`,
      [user.id],
    );
  }
}
