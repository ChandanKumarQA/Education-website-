import * as crypto from 'crypto';

export interface CreateOrderInput {
  orderId: string;
  amountPaise: number;
  currency: string;
}

export interface PaymentProvider {
  name: 'mock' | 'razorpay';
  createOrder(input: CreateOrderInput): Promise<{ providerOrderId: string }>;
  verifyPayment(payload: {
    orderId: string;
    paymentId: string;
    signature?: string;
  }): Promise<boolean>;
  verifyWebhook(rawBody: string, signature: string): boolean;
  refundPayment(paymentId: string, amountPaise: number): Promise<{ refundId: string }>;
}

export class MockPaymentProvider implements PaymentProvider {
  name: 'mock' = 'mock';

  async createOrder(input: CreateOrderInput) {
    return { providerOrderId: `mock_order_${input.orderId.slice(0, 8)}` };
  }

  async verifyPayment() {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('MockPaymentProvider is disabled in production');
    }
    return true;
  }

  verifyWebhook() {
    return process.env.NODE_ENV !== 'production';
  }

  async refundPayment(paymentId: string) {
    return { refundId: `mock_rfnd_${paymentId.slice(0, 8)}` };
  }
}

export class RazorpayPaymentProvider implements PaymentProvider {
  name: 'razorpay' = 'razorpay';

  async createOrder(input: CreateOrderInput) {
    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) {
      throw new Error('Razorpay credentials not configured');
    }
    const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const res = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amount: input.amountPaise,
        currency: input.currency,
        receipt: input.orderId,
      }),
    });
    if (!res.ok) throw new Error('Failed to create Razorpay order');
    const data = (await res.json()) as { id: string };
    return { providerOrderId: data.id };
  }

  async verifyPayment(payload: { orderId: string; paymentId: string; signature?: string }) {
    const secret = process.env.RAZORPAY_KEY_SECRET || '';
    if (!payload.signature) return false;
    const expected = crypto
      .createHmac('sha256', secret)
      .update(`${payload.orderId}|${payload.paymentId}`)
      .digest('hex');
    return expected === payload.signature;
  }

  verifyWebhook(rawBody: string, signature: string) {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET || '';
    const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
    return expected === signature;
  }

  async refundPayment(paymentId: string, amountPaise: number) {
    return { refundId: `rzp_rfnd_${paymentId.slice(0, 8)}_${amountPaise}` };
  }
}

export function getPaymentProvider(): PaymentProvider {
  const mode = process.env.PAYMENT_MODE || 'mock';
  if (mode === 'razorpay') return new RazorpayPaymentProvider();
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Mock payment mode cannot be used in production');
  }
  return new MockPaymentProvider();
}
