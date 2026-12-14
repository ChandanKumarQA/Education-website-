import { createHmac, timingSafeEqual } from 'crypto';

export function hmacHex(secret: string, data: string) {
  return createHmac('sha256', secret).update(data).digest('hex');
}
export function safeEqualHex(a: string, b: string) {
  const x = Buffer.from(a, 'hex'), y = Buffer.from(b, 'hex');
  return x.length === y.length && x.length > 0 && timingSafeEqual(x, y);
}
/** Checkout signature: HMAC_SHA256(order_id|payment_id, key_secret) */
export function verifyCheckoutSignature(orderId: string, paymentId: string, signature: string, secret: string) {
  return safeEqualHex(hmacHex(secret, `${orderId}|${paymentId}`), signature);
}
/** Webhook signature: HMAC_SHA256(raw body, webhook_secret) */
export function verifyWebhookSignature(rawBody: Buffer | string, signature: string, secret: string) {
  return safeEqualHex(hmacHex(secret, rawBody.toString()), signature);
}
export async function createRazorpayOrder(amountPaise: number, receipt: string) {
  const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64');
  const r = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST', headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ amount: amountPaise, currency: 'INR', receipt }),
  });
  if (!r.ok) throw new Error(`Razorpay order failed: ${r.status}`);
  return (await r.json()) as { id: string };
}
