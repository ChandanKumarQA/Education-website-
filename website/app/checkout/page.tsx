'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { ShieldCheck, ArrowRight, Tag, Loader2 } from 'lucide-react';
import AppShell from '@/components/AppShell';
import PaymentMethodsPanel, { PaymentMethodTab } from '@/components/PaymentMethodsPanel';
import { api, authed, computeDiscountPercent, token, Course, resolveMediaUrl } from '@/services/api';

function CheckoutContent() {
  const params = useSearchParams();
  const router = useRouter();
  const courseId = params.get('courseId') || '';

  const [course, setCourse] = useState<Course | null>(null);
  const [coupon, setCoupon] = useState('');
  const [method, setMethod] = useState<PaymentMethodTab>('upi');
  const [selectedBank, setSelectedBank] = useState('SBI');
  const [selectedWallet, setSelectedWallet] = useState('Amazon Pay');
  const [upiId, setUpiId] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token()) {
      router.replace(`/login?next=${encodeURIComponent(`/checkout?courseId=${courseId}`)}`);
      return;
    }
    if (!courseId) {
      setCourse(null);
      setLoading(false);
      return;
    }
    api<Course>(`/public/courses/${encodeURIComponent(courseId)}`)
      .then((found) => setCourse(found))
      .catch(() => setCourse(null))
      .finally(() => setLoading(false));
  }, [courseId, router]);

  async function handleProceed() {
    if (!course) return;
    setBusy(true);
    setError(null);
    try {
      const res = await authed<{ alreadyEnrolled?: boolean; enrolled?: boolean; orderId?: string }>('/payments/orders', {
        method: 'POST',
        body: JSON.stringify({
          courseId: course.id,
          ...(course.pricePaise > 0 && coupon.trim() ? { couponCode: coupon.trim() } : {}),
        }),
      });
      if (res.alreadyEnrolled || res.enrolled) {
        router.push(`/learn/${course.id}`);
        return;
      }
      if (res.orderId) {
        const qs = new URLSearchParams({ method });
        if (method === 'netbanking') qs.set('bank', selectedBank);
        if (method === 'wallet') qs.set('wallet', selectedWallet);
        router.push(`/payment/${res.orderId}?${qs.toString()}`);
      }
    } catch (e: any) {
      setError(e?.message || 'Could not create order');
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <AppShell>
        <div className="mx-auto max-w-4xl p-8 text-center text-sm text-ink-muted">Loading checkout...</div>
      </AppShell>
    );
  }

  if (!course) {
    return (
      <AppShell>
        <div className="mx-auto max-w-xl p-12 text-center">
          <p className="text-base font-bold text-ink dark:text-white">Course not found</p>
          <Link href="/courses" className="mt-4 inline-block text-sm font-semibold text-primary">
            Back to Courses
          </Link>
        </div>
      </AppShell>
    );
  }

  const isFree = course.pricePaise === 0;
  const priceRupees = Math.round(course.pricePaise / 100);
  const originalRupees = course.originalPricePaise && course.originalPricePaise > course.pricePaise
    ? Math.round(course.originalPricePaise / 100)
    : priceRupees;
  const offPct = computeDiscountPercent(course.originalPricePaise, course.pricePaise);
  const imgSrc = resolveMediaUrl(course.thumbnailUrl);

  if (isFree) {
    return (
      <AppShell>
        <div className="mx-auto max-w-xl rounded-2xl border border-emerald-200 bg-white p-6 shadow-card dark:border-emerald-900 dark:bg-slate-900">
          <span className="inline-block rounded-full bg-emerald-100 px-3 py-1 text-[11px] font-extrabold text-emerald-700">
            FREE COURSE — NO PAYMENT REQUIRED
          </span>
          <div className="mt-4 flex items-center gap-4">
            {imgSrc && <img src={imgSrc} alt={course.title} className="h-20 w-20 shrink-0 rounded-xl object-cover" />}
            <div>
              <h1 className="text-lg font-extrabold text-ink dark:text-white">{course.title}</h1>
              <p className="mt-0.5 text-xs text-ink-muted">Enroll directly for ₹0 — koi payment screen ya card nahi chahiye.</p>
            </div>
          </div>
          {error && <p className="mt-3 text-xs font-semibold text-danger">{error}</p>}
          <button
            type="button"
            disabled={busy}
            onClick={handleProceed}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Enroll Free &amp; Start Learning
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left: Course Summary + Full Multi-Method Payment Selector */}
        <div className="space-y-5 lg:col-span-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <h1 className="text-xl font-extrabold text-ink dark:text-white">Checkout</h1>
            <p className="mt-0.5 text-xs text-ink-muted">
              Select your preferred payment method — UPI, Cards, EMI, Netbanking, or Digital Wallet.
            </p>

            <div className="mt-4 flex flex-col gap-4 rounded-xl border border-slate-100 bg-surface p-4 dark:border-slate-800 dark:bg-slate-800/50 sm:flex-row sm:items-center">
              {imgSrc ? (
                <img src={imgSrc} alt={course.title} className="h-24 w-24 shrink-0 rounded-xl object-cover" />
              ) : (
                <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-secondary to-primary text-xs font-bold text-white">
                  EngineersGuru
                </div>
              )}
              <div>
                <h2 className="text-base font-bold text-ink dark:text-white">{course.title}</h2>
                <p className="mt-0.5 text-xs text-ink-muted">
                  Validity: {course.validityLabel || `${course.validityDays || 365} Days`}
                </p>
                <div className="mt-1.5 space-y-0.5">
                  {offPct > 0 && (
                    <div className="flex items-center gap-1.5 text-xs">
                      <span className="text-ink-muted line-through">₹{originalRupees.toLocaleString('en-IN')}</span>
                      <span className="font-bold text-emerald-600 dark:text-emerald-400">({offPct}% OFF)</span>
                    </div>
                  )}
                  <p className="text-sm font-extrabold text-primary">
                    {course.pricePaise === 0 ? 'Free' : `₹${priceRupees.toLocaleString('en-IN')}`}
                    {course.validityLabel ? ` for ${course.validityLabel}` : ''}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <PaymentMethodsPanel
            amountPaise={course.pricePaise}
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
        </div>

        {/* Right: Price Summary */}
        <div className="h-fit space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-base font-extrabold text-ink dark:text-white">Price Summary</h3>

          <div className="relative">
            <Tag className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
            <input
              value={coupon}
              onChange={(e) => setCoupon(e.target.value.toUpperCase())}
              placeholder="Coupon code"
              className="w-full rounded-xl border border-slate-200 bg-surface py-2 pl-8 pr-3 text-xs uppercase outline-none focus:border-primary dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div className="space-y-2.5 border-t border-slate-100 pt-4 text-xs dark:border-slate-800">
            {offPct > 0 && (
              <>
                <div className="flex justify-between text-ink-muted">
                  <span>Original Price</span>
                  <span className="line-through">₹{originalRupees.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between text-emerald-600">
                  <span>Offer Discount ({offPct}% OFF)</span>
                  <span>-₹{(originalRupees - priceRupees).toLocaleString('en-IN')}</span>
                </div>
              </>
            )}
            <div className="flex justify-between text-ink-muted">
              <span>Selected Method</span>
              <span className="font-bold uppercase text-ink dark:text-white">{method}</span>
            </div>
            <div className="flex justify-between border-t border-slate-100 pt-3 text-base font-extrabold text-ink dark:border-slate-800 dark:text-white">
              <span>Total Payable</span>
              <span>₹{priceRupees.toLocaleString('en-IN')}</span>
            </div>
          </div>

          {error && <p className="text-xs font-semibold text-accent">{error}</p>}

          <button
            type="button"
            disabled={busy}
            onClick={handleProceed}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-bold text-white transition hover:bg-primary-dark disabled:opacity-60"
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
    </AppShell>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm">Loading...</div>}>
      <CheckoutContent />
    </Suspense>
  );
}
