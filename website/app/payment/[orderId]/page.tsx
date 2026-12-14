'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { CheckCircle2, XCircle, Loader2, ShieldAlert, ArrowLeft } from 'lucide-react';
import { authed } from '@/services/api';

interface OrderDetails {
  orderId: string;
  courseId: string;
  courseTitle: string;
  amountPaise: number;
  status: string;
}

export default function PaymentPage() {
  const params = useParams<{ orderId: string }>();
  const router = useRouter();
  const orderId = params?.orderId || '';

  const [order, setOrder] = useState<OrderDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    authed<OrderDetails>(`/payments/orders/${orderId}`)
      .then((data) => setOrder(data))
      .catch((e) => setError(e?.message || 'Unable to load order'))
      .finally(() => setLoading(false));
  }, [orderId]);

  async function simulate(outcome: 'success' | 'failed') {
    setBusy(true);
    setError(null);
    try {
      const res = await authed<{ ok: boolean; orderId: string; transactionId?: string; courseId?: string; reason?: string }>(
        '/payments/mock/simulate',
        {
          method: 'POST',
          body: JSON.stringify({ orderId, outcome }),
        },
      );
      if (res.ok) {
        router.push(`/payment/success?orderId=${orderId}&txnId=${res.transactionId || ''}&courseId=${res.courseId || order?.courseId || ''}`);
      } else {
        router.push(`/payment/failed?orderId=${orderId}&reason=${encodeURIComponent(res.reason || 'Payment failed')}`);
      }
    } catch (e: any) {
      setError(e?.message || 'Simulation failed');
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <div className="p-12 text-center text-sm text-ink-muted">Loading payment session...</div>;
  }

  if (error || !order) {
    return (
      <div className="mx-auto max-w-md p-12 text-center space-y-3">
        <p className="text-sm font-bold text-accent">{error || 'Order not found'}</p>
        <button type="button" onClick={() => router.push('/courses')} className="text-xs font-semibold text-primary">
          Back to Courses
        </button>
      </div>
    );
  }

  const amountRupees = Math.round(order.amountPaise / 100);

  return (
    <div className="min-h-screen bg-surface py-10 px-4">
      <div className="mx-auto max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
        <div className="bg-secondary px-6 py-5 text-white">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-primary-light">EduVantage Payments</p>
          <h1 className="mt-1 text-lg font-bold">{order.courseTitle}</h1>
          <p className="mt-0.5 font-mono text-xs text-slate-300">Order ID: {order.orderId.slice(0, 12)}</p>
        </div>

        <div className="p-6 space-y-5 text-center">
          <div>
            <p className="text-xs text-ink-muted">Amount Payable</p>
            <p className="text-3xl font-extrabold text-ink">₹{amountRupees.toLocaleString('en-IN')}</p>
          </div>

          {/* Dummy QR Code */}
          <div className="mx-auto w-fit rounded-2xl border-2 border-dashed border-primary/40 bg-surface p-4">
            <svg width="150" height="150" viewBox="0 0 150 150" className="mx-auto text-secondary" aria-label="Demo QR Code">
              <rect width="150" height="150" fill="#ffffff" rx="8" />
              <rect x="12" y="12" width="36" height="36" fill="none" stroke="currentColor" strokeWidth="6" />
              <rect x="22" y="22" width="16" height="16" fill="currentColor" />
              <rect x="102" y="12" width="36" height="36" fill="none" stroke="currentColor" strokeWidth="6" />
              <rect x="112" y="22" width="16" height="16" fill="currentColor" />
              <rect x="12" y="102" width="36" height="36" fill="none" stroke="currentColor" strokeWidth="6" />
              <rect x="22" y="112" width="16" height="16" fill="currentColor" />
              <rect x="62" y="20" width="12" height="12" fill="currentColor" />
              <rect x="62" y="44" width="24" height="12" fill="currentColor" />
              <rect x="56" y="68" width="38" height="14" fill="#129EAD" />
              <rect x="20" y="64" width="20" height="20" fill="currentColor" />
              <rect x="104" y="64" width="26" height="20" fill="currentColor" />
              <rect x="64" y="104" width="20" height="26" fill="currentColor" />
              <rect x="102" y="104" width="28" height="28" fill="currentColor" />
            </svg>
            <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-700">
              <ShieldAlert className="h-3 w-3" />
              DEMO PAYMENT – NOT A REAL PAYMENT QR
            </p>
            <p className="mt-1 text-[11px] text-ink-muted">UPI ID: eduvantage@demobank</p>
          </div>

          {/* Dev-only Mock Simulator */}
          {process.env.NODE_ENV !== 'production' && (
            <div className="space-y-2.5 border-t border-slate-100 pt-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                Development Mock Simulator
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={() => simulate('success')}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                Simulate Successful Payment
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => simulate('failed')}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 py-2.5 text-xs font-semibold text-accent transition hover:bg-red-100 disabled:opacity-60"
              >
                <XCircle className="h-4 w-4" />
                Simulate Failed Payment
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => router.push('/courses')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-ink-muted hover:text-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Cancel Payment
          </button>
        </div>
      </div>
    </div>
  );
}
