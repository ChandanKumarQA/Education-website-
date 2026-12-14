import { Body, Controller, Get, NotFoundException, Post, Query, UseGuards } from '@nestjs/common';
import { AuthGuard, AuthUser, CurrentUser, Roles } from '../../common/auth';
import { DbService } from '../../database/db.service';

@Controller('admin/finance')
@UseGuards(AuthGuard)
@Roles('admin')
export class AdminFinanceController {
  constructor(private db: DbService) {}

  @Get('orders')
  async listOrders(
    @Query('search') search?: string,
    @Query('status') status?: string,
    @Query('courseId') courseId?: string,
  ) {
    const params: unknown[] = [];
    const where: string[] = [];

    if (search) {
      params.push(`%${search.trim()}%`);
      const idx = params.length;
      where.push(
        `(u.full_name ILIKE $${idx} OR u.email ILIKE $${idx} OR COALESCE(u.mobile, '') ILIKE $${idx} OR o.id::text ILIKE $${idx} OR COALESCE(p.razorpay_payment_id, '') ILIKE $${idx})`,
      );
    }

    if (status && status !== 'all') {
      params.push(status.toLowerCase());
      where.push(`o.status::text = $${params.length}`);
    }

    if (courseId && courseId !== 'all') {
      params.push(courseId);
      where.push(`o.course_id = $${params.length}`);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const rows = await this.db.query(
      `SELECT
         o.id AS "orderId",
         o.razorpay_order_id AS "gatewayOrderId",
         o.amount_paise AS "finalAmountPaise",
         COALESCE(o.original_amount_paise, c.price_paise) AS "originalPricePaise",
         COALESCE(o.discount_paise, 0) AS "discountPaise",
         o.status AS "paymentStatus",
         o.created_at AS "orderDate",
         u.id AS "studentId",
         u.full_name AS "studentName",
         u.email AS "studentEmail",
         u.mobile AS "studentMobile",
         c.id AS "courseId",
         c.title AS "courseName",
         cp.code AS "couponCode",
         p.id AS "paymentId",
         p.razorpay_payment_id AS "transactionId",
         COALESCE(p.payment_gateway, 'razorpay') AS "paymentGateway",
         COALESCE(p.payment_method, 'UPI / Card') AS "paymentMethod",
         p.created_at AS "paymentDate",
         ce.enrolled_at AS "enrolledAt",
         CASE WHEN ce.user_id IS NOT NULL THEN 'Active' ELSE 'Not Enrolled' END AS "enrollmentStatus"
       FROM orders o
       JOIN users u ON u.id = o.user_id
       JOIN courses c ON c.id = o.course_id
       LEFT JOIN coupons cp ON cp.id = o.coupon_id
       LEFT JOIN payments p ON p.order_id = o.id
       LEFT JOIN course_enrollments ce ON ce.user_id = o.user_id AND ce.course_id = o.course_id
       ${whereSql}
       ORDER BY o.created_at DESC
       LIMIT 200`,
      params,
    );

    return rows;
  }

  @Get('stats')
  async getStats() {
    const summaryRes = await this.db.query(`
      SELECT
        COALESCE(SUM(CASE WHEN status = 'paid' THEN amount_paise ELSE 0 END), 0)::bigint AS "totalRevenuePaise",
        COALESCE(SUM(CASE WHEN status = 'paid' AND created_at::date = CURRENT_DATE THEN amount_paise ELSE 0 END), 0)::bigint AS "todayRevenuePaise",
        COALESCE(SUM(CASE WHEN status = 'paid' AND date_trunc('month', created_at) = date_trunc('month', now()) THEN amount_paise ELSE 0 END), 0)::bigint AS "monthRevenuePaise",
        COUNT(*) FILTER (WHERE status = 'paid')::int AS "successfulCount",
        COUNT(*) FILTER (WHERE status IN ('created', 'pending'))::int AS "pendingCount",
        COUNT(*) FILTER (WHERE status = 'failed')::int AS "failedCount"
      FROM orders
    `);

    const refundsRes = await this.db.query(
      `SELECT COALESCE(SUM(amount_paise), 0)::bigint AS "refundsTotalPaise" FROM refunds WHERE status = 'processed'`,
    );

    const courseRevRes = await this.db.query(`
      SELECT c.id, c.title, COALESCE(SUM(o.amount_paise), 0)::bigint AS "revenuePaise", COUNT(o.id)::int AS "ordersCount"
      FROM courses c
      LEFT JOIN orders o ON o.course_id = c.id AND o.status = 'paid'
      GROUP BY c.id, c.title
      ORDER BY "revenuePaise" DESC
      LIMIT 6
    `);

    return {
      ...summaryRes[0],
      refundsTotalPaise: refundsRes[0]?.refundsTotalPaise ?? '0',
      courseRevenue: courseRevRes,
    };
  }

  @Post('refunds')
  async processRefund(
    @CurrentUser() admin: AuthUser,
    @Body() body: { orderId: string; reason?: string },
  ) {
    const orderRes = await this.db.query(
      `SELECT o.id, o.user_id, o.amount_paise, o.status, p.id AS payment_id
       FROM orders o
       LEFT JOIN payments p ON p.order_id = o.id
       WHERE o.id = $1`,
      [body.orderId],
    );
    const order = orderRes[0];
    if (!order) throw new NotFoundException('Order not found');

    if (order.payment_id) {
      await this.db.query(
        `INSERT INTO refunds (payment_id, order_id, user_id, amount_paise, reason, status, gateway_refund_id, processed_by)
         VALUES ($1, $2, $3, $4, $5, 'processed', $6, $7)
         ON CONFLICT (gateway_refund_id) DO NOTHING`,
        [
          order.payment_id,
          order.id,
          order.user_id,
          order.amount_paise,
          body.reason || 'Admin initiated refund',
          `rfnd_${order.id.slice(0, 8)}`,
          admin.id,
        ],
      );
    }

    await this.db.query(`UPDATE orders SET status = 'refunded', updated_at = now() WHERE id = $1`, [order.id]);
    await this.db.query(
      `INSERT INTO audit_logs (actor_id, action, entity, entity_id, meta)
       VALUES ($1, 'refund_processed', 'orders', $2, $3)`,
      [admin.id, order.id, JSON.stringify({ reason: body.reason || 'Admin initiated refund' })],
    );

    return { ok: true, orderId: order.id, status: 'refunded' };
  }
}
