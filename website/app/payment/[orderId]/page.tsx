'use client';

import { useState, useEffect, Suspense } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { CheckCircle2, XCircle, Loader2, ArrowLeft } from 'lucide-react';
import PaymentMethodsPanel, { PaymentMethodTab } from '@/components/PaymentMethodsPanel';
import { authed } from '@/services/api';

interface OrderDetails {
  orderId: string;
  courseId: string;
  courseTitle: string;
  amountPaise: number;
  status: string;
}

function PaymentContent() {
  const params = useParams<{ orderId: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const orderId = params?.orderId || '';
  const initialMethod = (searchParams.get('method') as PaymentMethodTab) || 'upi';

  const [order, setOrder] = useState<OrderDetails | null>(null);
  const [method, setMethod] = useState<PaymentMethodTab>(
    ['upi', 'card', 'emi', 'netbanking', 'wallet'].includes(initialMethod) ? initialMethod : 'upi',
  );
  const [selectedBank, setSelectedBank] = useState(searchParams.get('bank') || 'SBI');
  const [selectedWallet, setSelectedWallet] = useState(searchParams.get('wallet') || 'Amazon Pay');
  const [upiId, setUpiId] = useState('');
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
      <div className="mx-auto max-w-md space-y-3 p-12 text-center">
        <p className="text-sm font-bold text-accent">{error || 'Order not found'}</p>
        <button type="button" onClick={() => router.push('/courses')} className="text-xs font-semibold text-primary">
          Back to Courses
        </button>
      </div>
    );
  }

  const amountRupees = Math.round(order.amountPaise / 100);

  return (
    <div className="min-h-screen bg-surface px-4 py-8">
      <div className="mx-auto max-w-3xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-secondary px-6 py-4 text-white shadow-card">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-widest text-indigo-200">EngineersGuru Payments</p>
            <h1 className="mt-0.5 text-lg font-extrabold">{order.courseTitle}</h1>
            <p className="font-mono text-xs text-slate-300">Order ID: {order.orderId.slice(0, 12)}</p>
          </div>
          <div className="text-right">
            <p className="text-[11px] text-slate-300">Amount Payable</p>
            <p className="text-2xl font-black">₹{amountRupees.toLocaleString('en-IN')}</p>
          </div>
        </div>

        <PaymentMethodsPanel
          amountPaise={order.amountPaise}
          selectedMethod={method}
          onSelectMethod={setMethod}
          selectedBank={selectedBank}
          onSelectBank={setSelectedBank}
          selectedWallet={selectedWallet}
          onSelectWallet={setSelectedWallet}
          upiId={upiId}
          onUpiIdChange={setUpiId}
          isDemoQr
          showTimer
        />

        {process.env.NODE_ENV !== 'production' ? (
          <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
            <p className="text-center text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              Development Mock Simulator (Disabled in Production)
            </p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => simulate('success')}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:opacity-60"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                Simulate Successful Payment
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => simulate('failed')}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 py-3 text-xs font-bold text-accent transition hover:bg-red-100 disabled:opacity-60"
              >
                <XCircle className="h-4 w-4" />
                Simulate Failed Payment
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-center text-xs text-amber-800">
            Live Razorpay credentials (<code>RAZORPAY_KEY_ID</code>, <code>RAZORPAY_KEY_SECRET</code>) are required to process real UPI, Card, EMI, Netbanking &amp; Wallet payments.
          </div>
        )}

        <div className="text-center">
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

export default function PaymentPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm">Loading...</div>}>
      <PaymentContent />
    </Suspense>
  );
}
