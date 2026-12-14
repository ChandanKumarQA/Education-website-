'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { XCircle, RotateCcw } from 'lucide-react';

function FailedContent() {
  const params = useSearchParams();
  const orderId = params.get('orderId') || '—';
  const reason = params.get('reason') || 'Payment was declined or cancelled.';

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface px-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-100 bg-white p-8 text-center shadow-card space-y-5">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-red-50 text-accent">
          <XCircle className="h-10 w-10" />
        </div>
        <div>
          <h1 className="text-2xl font-extrabold text-ink">Payment Failed</h1>
          <p className="mt-1 text-xs text-ink-muted">{reason}</p>
          <p className="mt-2 font-mono text-[11px] text-ink-muted">Order ID: {orderId}</p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Link
            href={orderId !== '—' ? `/payment/${orderId}` : '/courses'}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary py-2.5 text-xs font-semibold text-white hover:bg-primary-dark"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Retry Payment
          </Link>
          <Link
            href="/courses"
            className="inline-flex items-center justify-center rounded-xl border border-slate-200 py-2.5 text-xs font-semibold text-ink hover:border-primary"
          >
            Back to Courses
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function PaymentFailedPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm">Loading...</div>}>
      <FailedContent />
    </Suspense>
  );
}
