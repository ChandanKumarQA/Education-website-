'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { ShieldCheck, QrCode, CreditCard, ArrowRight, Tag, Loader2 } from 'lucide-react';
import { listCourses, authed, token, Course } from '@/services/api';

function CheckoutContent() {
  const params = useSearchParams();
  const router = useRouter();
  const courseId = params.get('courseId') || '';

  const [course, setCourse] = useState<Course | null>(null);
  const [coupon, setCoupon] = useState('');
  const [method, setMethod] = useState<'upi' | 'razorpay'>('upi');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token()) {
      router.replace(`/login?next=${encodeURIComponent(`/checkout?courseId=${courseId}`)}`);
      return;
    }
    listCourses()
      .then((list) => {
        const found = list.find((c) => c.id === courseId) || null;
        setCourse(found);
      })
      .finally(() => setLoading(false));
  }, [courseId, router]);

  async function handleProceed() {
    if (!course) return;
    setBusy(true);
    setError(null);
    try {
      const res = await authed<{ alreadyEnrolled?: boolean; orderId?: string }>('/payments/orders', {
        method: 'POST',
        body: JSON.stringify({ courseId: course.id, couponCode: coupon.trim() || undefined }),
      });
      if (res.alreadyEnrolled) {
        router.push(`/courses/${course.id}`);
        return;
      }
      if (res.orderId) {
        router.push(`/payment/${res.orderId}`);
      }
    } catch (e: any) {
      setError(e?.message || 'Could not create order');
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <div className="mx-auto max-w-4xl p-8 text-center text-sm text-ink-muted">Loading checkout...</div>;
  }

  if (!course) {
    return (
      <div className="mx-auto max-w-xl p-12 text-center">
        <p className="text-base font-bold text-ink">Course not found</p>
        <Link href="/courses" className="mt-4 inline-block text-sm font-semibold text-primary">
          Back to Courses
        </Link>
      </div>
    );
  }

  const priceRupees = Math.round(course.pricePaise / 100);
  const originalRupees = Math.round(priceRupees * 1.4);

  return (
    <div className="min-h-screen bg-surface py-10 px-4">
      <div className="mx-auto grid max-w-5xl grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left: Course Details & Payment Method */}
        <div className="space-y-6 lg:col-span-2">
          <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-card">
            <h1 className="text-xl font-bold text-ink">Checkout</h1>
            <p className="mt-1 text-xs text-ink-muted">Review your course details and select a payment method.</p>

            <div className="mt-5 flex flex-col gap-4 rounded-xl border border-slate-100 bg-surface p-4 sm:flex-row sm:items-center">
              <div className="flex h-20 w-full shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-secondary to-primary text-xs font-bold text-white sm:w-32">
                EduVantage
              </div>
              <div>
                <h2 className="text-base font-bold text-ink">{course.title}</h2>
                <p className="mt-0.5 text-xs text-ink-muted">Faculty: Expert Mentor • Validity: 12 Months</p>
                <p className="mt-1 text-sm font-bold text-primary">
                  {course.pricePaise === 0 ? 'Free' : `₹${priceRupees.toLocaleString('en-IN')}`}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-card space-y-4">
            <h3 className="text-sm font-bold uppercase tracking-wider text-ink">Payment Method</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setMethod('upi')}
                className={`flex items-center gap-3 rounded-xl border p-4 text-left transition ${
                  method === 'upi' ? 'border-primary bg-primary-light/40' : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <QrCode className="h-5 w-5 text-primary" />
                <div>
                  <p className="text-sm font-bold text-ink">UPI / QR Payment</p>
                  <p className="text-[11px] text-ink-muted">Demo QR & Mock Simulator</p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setMethod('razorpay')}
                className={`flex items-center gap-3 rounded-xl border p-4 text-left transition ${
                  method === 'razorpay' ? 'border-primary bg-primary-light/40' : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <CreditCard className="h-5 w-5 text-secondary" />
                <div>
                  <p className="text-sm font-bold text-ink">Razorpay</p>
                  <p className="text-[11px] text-ink-muted">Cards, NetBanking, UPI</p>
                </div>
              </button>
            </div>
          </div>
        </div>

        {/* Right: Price Summary */}
        <div className="h-fit rounded-2xl border border-slate-100 bg-white p-6 shadow-card space-y-5">
          <h3 className="text-base font-bold text-ink">Price Summary</h3>

          <div className="flex gap-2">
            <div className="relative flex-1">
              <Tag className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
              <input
                value={coupon}
                onChange={(e) => setCoupon(e.target.value)}
                placeholder="Coupon code"
                className="w-full rounded-xl border border-slate-200 bg-surface py-2 pl-8 pr-3 text-xs outline-none focus:border-primary"
              />
            </div>
          </div>

          <div className="space-y-2.5 border-t border-slate-100 pt-4 text-xs">
            <div className="flex justify-between text-ink-muted">
              <span>Original Price</span>
              <span className="line-through">₹{originalRupees.toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between text-emerald-600">
              <span>Course Discount</span>
              <span>-₹{(originalRupees - priceRupees).toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between border-t border-slate-100 pt-3 text-base font-bold text-ink">
              <span>Total Payable</span>
              <span>₹{priceRupees.toLocaleString('en-IN')}</span>
            </div>
          </div>

          {error && <p className="text-xs font-semibold text-accent">{error}</p>}

          <button
            type="button"
            disabled={busy}
            onClick={handleProceed}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-semibold text-white transition hover:bg-primary-dark disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Proceed to Payment
            <ArrowRight className="h-4 w-4" />
          </button>

          <p className="flex items-center justify-center gap-1.5 text-[11px] text-ink-muted">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            100% Secure Server-Verified Checkout
          </p>
        </div>
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm">Loading...</div>}>
      <CheckoutContent />
    </Suspense>
  );
}
