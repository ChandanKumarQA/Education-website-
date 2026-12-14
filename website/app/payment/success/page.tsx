'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { CheckCircle2, ArrowRight } from 'lucide-react';

function SuccessContent() {
  const params = useSearchParams();
  const orderId = params.get('orderId') || '—';
  const txnId = params.get('txnId') || '—';
  const courseId = params.get('courseId') || '';

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface px-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-100 bg-white p-8 text-center shadow-card space-y-5">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
          <CheckCircle2 className="h-10 w-10" />
        </div>
        <div>
          <h1 className="text-2xl font-extrabold text-ink">SUCCESSFUL PAYMENT!</h1>
          <p className="mt-1 text-xs text-ink-muted">Your course enrollment is active. You can start learning right away.</p>
        </div>
        <div className="space-y-1.5 rounded-xl bg-surface p-4 text-left text-xs">
          <p><strong>Order ID:</strong> <span className="font-mono">{orderId}</span></p>
          <p><strong>Transaction ID:</strong> <span className="font-mono">{txnId}</span></p>
          <p><strong>Status:</strong> <span className="font-semibold text-emerald-600">Confirmed & Enrolled</span></p>
        </div>
        <Link
          href={courseId ? `/courses/${courseId}` : '/dashboard/student/my-courses'}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-semibold text-white transition hover:bg-primary-dark"
        >
          Start Learning <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}

export default function PaymentSuccessPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm">Loading...</div>}>
      <SuccessContent />
    </Suspense>
  );
}
