'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Crown,
  ShieldCheck,
  Sparkles,
  Tag,
  Wallet,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import { api, authed, formatDateIST, formatINR, getAccessToken } from '@/services/api';

interface Benefit {
  key: string;
  label: string;
  description?: string;
}

interface Plan {
  id: string;
  planVersionId: string;
  name: string;
  description: string;
  isRecommended: boolean;
  pricePaise: number;
  originalPricePaise: number;
  discountPercent: number;
  validityDays: number;
  deviceLimit: number;
  benefits: Benefit[];
}

interface PlansPayload {
  gatewayConfigured: boolean;
  gstRatePercent: number;
  taxInclusive: boolean;
  renewalRule?: string;
  renewalRuleText?: string;
  benefits: Benefit[];
  plans: Plan[];
}

interface MyPassStatus {
  state: 'never' | 'active' | 'expiring' | 'expired' | 'grace' | 'pending' | 'cancelled' | 'payment_failed' | 'refunded';
  statusLabel?: string;
  daysLeft: number;
  renewalRuleText?: string;
  walletBalancePaise: number;
  subscription?: { planName: string; startsAt: string; endsAt: string; status: string } | null;
}

declare global {
  interface Window {
    Razorpay?: any;
  }
}

export default function PassPage() {
  const [catalog, setCatalog] = useState<PlansPayload | null>(null);
  const [status, setStatus] = useState<MyPassStatus | null>(null);
  const [selectedId, setSelectedId] = useState<string>('');
  const [couponInput, setCouponInput] = useState('');
  const [couponResult, setCouponResult] = useState<{ valid: boolean; discountPaise: number; message: string } | null>(null);
  const [applyWallet, setApplyWallet] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await api<PlansPayload>('/pass/plans');
      setCatalog(res);
      const urlPlan = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('plan') : null;
      const fromUrl = urlPlan ? res.plans.find((p) => p.planVersionId === urlPlan || p.id === urlPlan) : null;
      const rec = fromUrl || res.plans.find((p) => p.isRecommended) || res.plans[res.plans.length - 1];
      if (rec) setSelectedId(rec.planVersionId);
      if (getAccessToken()) {
        const me = await authed<MyPassStatus>('/pass/me').catch(() => null);
        if (me) setStatus(me);
      }
    } catch (e: any) {
      setError(e.message || 'Failed to load subscription plans.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const selectedPlan = catalog?.plans.find((p) => p.planVersionId === selectedId) || null;

  async function applyCoupon() {
    if (!selectedPlan || !couponInput.trim()) return;
    if (!getAccessToken()) {
      setCouponResult({ valid: false, discountPaise: 0, message: 'Please sign in first to apply a coupon.' });
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await authed<{ valid: boolean; discountPaise: number; message: string }>(
        '/pass/coupons/validate',
        {
          method: 'POST',
          body: JSON.stringify({
            code: couponInput.trim(),
            planVersionId: selectedPlan.planVersionId,
            channel: 'web',
          }),
        },
      );
      setCouponResult(res);
    } catch (e: any) {
      setCouponResult({ valid: false, discountPaise: 0, message: e.message });
    } finally {
      setBusy(false);
    }
  }

  const discountPaise = couponResult?.valid ? couponResult.discountPaise : 0;
  const afterDiscount = Math.max(0, (selectedPlan?.pricePaise || 0) - discountPaise);
  const walletCap = Math.floor(afterDiscount * 0.5);
  const walletUsed =
    applyWallet && status?.walletBalancePaise ? Math.min(walletCap, status.walletBalancePaise) : 0;
  const finalPayable = Math.max(0, afterDiscount - walletUsed);
  const gstIncluded =
    catalog && catalog.gstRatePercent > 0
      ? finalPayable - Math.round((finalPayable * 100) / (100 + catalog.gstRatePercent))
      : 0;

  async function handlePurchase() {
    if (!selectedPlan) return;
    if (!getAccessToken()) {
      window.location.href = `/login?next=${encodeURIComponent(`/pass?plan=${selectedPlan.planVersionId}`)}`;
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await authed<any>('/pass/orders', {
        method: 'POST',
        body: JSON.stringify({
          planVersionId: selectedPlan.planVersionId,
          couponCode: couponResult?.valid ? couponInput.trim() : undefined,
          applyWallet,
          idempotencyKey: `${selectedPlan.planVersionId}_${Date.now()}`,
          channel: 'web',
        }),
      });
      if (res.zeroPayableActivated) {
        setNotice('Pass activated! Your coupon/credits covered the full amount.');
        await load();
        return;
      }
      if (!res.razorpayKeyId || !res.order?.gatewayOrderId) {
        setError('Payment gateway is not configured yet. Add Razorpay credentials in backend/.env.');
        return;
      }
      // Load real Razorpay checkout SDK dynamically
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => {
        const rzp = new window.Razorpay({
          key: res.razorpayKeyId,
          amount: res.breakdown.totalPaise,
          currency: 'INR',
          name: 'EngineersGuru',
          description: selectedPlan.name,
          order_id: res.order.gatewayOrderId,
          method: {
            upi: true,
            card: true,
            emi: true,
            netbanking: true,
            wallet: true,
          },
          handler: async (resp: any) => {
            try {
              await authed('/pass/payments/verify', {
                method: 'POST',
                body: JSON.stringify({
                  orderId: res.order.id,
                  razorpayOrderId: resp.razorpay_order_id,
                  razorpayPaymentId: resp.razorpay_payment_id,
                  razorpaySignature: resp.razorpay_signature,
                }),
              });
              setNotice('Payment verified and EngineersGuru Pass activated!');
              await load();
            } catch (e: any) {
              setError(`Verification failed: ${e.message}`);
            }
          },
          theme: { color: '#4338CA' },
        });
        rzp.open();
      };
      script.onerror = () => setError('Unable to load Razorpay Checkout script.');
      document.body.appendChild(script);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell>
      <div className="space-y-6 pb-16">
        {/* Subscription State Banner (SRS §4.1) */}
        {status?.state === 'expired' && (
          <div className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-danger dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
            <AlertTriangle className="h-5 w-5 shrink-0" />
            <span>
              <strong>Your pass expired on {formatDateIST(status.subscription?.endsAt)}.</strong>{' '}
              Renew now to regain access to all mock tests, PYP shifts, notes, and unlimited practice.
            </span>
          </div>
        )}
        {status?.state === 'expiring' && (
          <div className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-warning dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
            <Clock className="h-5 w-5 shrink-0" />
            <span>
              <strong>{status.daysLeft} day(s) remaining</strong> on {status.subscription?.planName}. Renew early — remaining days stack automatically.
            </span>
          </div>
        )}
        {status?.state === 'active' && (
          <div className="flex items-center gap-3 rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-accent dark:border-teal-900/50 dark:bg-teal-950/30 dark:text-accent-soft">
            <CheckCircle2 className="h-5 w-5 shrink-0" />
            <span>
              <strong>{status.subscription?.planName} Active</strong> · Valid until{' '}
              {formatDateIST(status.subscription?.endsAt)} ({status.daysLeft} days left).
            </span>
          </div>
        )}
        {status?.state === 'pending' && (
          <div className="flex items-center gap-3 rounded-xl border border-indigo-200 bg-primary-light p-4 text-sm text-primary dark:border-indigo-900 dark:bg-primary/20 dark:text-primary-soft">
            <Clock className="h-5 w-5 shrink-0" />
            <span>We are confirming your recent payment. Check back shortly before retrying.</span>
          </div>
        )}

        {catalog && !catalog.gatewayConfigured && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-warning dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-300">
            <strong>Notice (no fake payments):</strong> Live Razorpay keys (
            <code>RAZORPAY_KEY_ID</code>, <code>RAZORPAY_KEY_SECRET</code>) are not configured in{' '}
            <code>backend/.env</code> yet. Plan selection and coupon validation run against the real PostgreSQL database, while checkout is gated until gateway credentials are added.
          </div>
        )}

        {notice && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-success">
            {notice}
          </div>
        )}
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-danger">
            {error}
          </div>
        )}

        <div className="flex flex-col gap-1">
          <h1 className="flex items-center gap-2 text-2xl font-extrabold sm:text-3xl">
            <Crown className="h-7 w-7 text-accent" /> Get Access to All Exams
          </h1>
          <p className="text-sm text-ink-muted dark:text-slate-400">
            One pass across SSC, Railways, GATE, State PSC, PSU, Banking, UPSC & Technical exams.
          </p>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="h-96 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800 lg:col-span-5" />
            <div className="h-96 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800 lg:col-span-7" />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left Column: Pass Benefits (SRS §8) */}
            <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
              <h2 className="flex items-center gap-2 text-lg font-bold text-accent dark:text-accent-soft">
                <Sparkles className="h-5 w-5" /> Everything Included in Pass
              </h2>
              <p className="mt-1 text-xs text-ink-muted dark:text-slate-400">
                Server-verified entitlements synced across Website, Android & iOS.
              </p>
              <ul className="mt-5 space-y-3.5">
                {((selectedPlan?.benefits?.length ? selectedPlan.benefits : catalog?.benefits) || []).map((b) => (
                  <li key={b.key} className="flex items-start gap-3">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success dark:text-emerald-400" />
                    <div>
                      <p className="text-sm font-semibold">{b.label}</p>
                      {b.description && (
                        <p className="text-xs text-ink-muted dark:text-slate-400">{b.description}</p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
              <div className="mt-6 rounded-lg bg-slate-50 p-3.5 text-xs text-ink-muted dark:bg-slate-800 dark:text-slate-300">
                <p className="flex items-center gap-1.5 font-semibold text-ink dark:text-white">
                  <ShieldCheck className="h-4 w-4 text-primary" /> Secure Payments & Store Compliance
                </p>
                <p className="mt-1">
                  Web checkout supports UPI, Cards, Net Banking & Wallets via Razorpay. Mobile apps use Google Play Billing / Apple In-App Purchase. Card details are never stored on EngineersGuru servers.
                </p>
              </div>
              <div className="mt-4 text-xs">
                <Link href="/activate" className="font-semibold text-primary hover:underline dark:text-primary-soft">
                  Have a product activation code? Redeem here →
                </Link>
              </div>
            </section>

            {/* Right Column: Plan Cards + Coupon + Summary */}
            <section className="space-y-4 lg:col-span-7">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {(catalog?.plans || []).map((plan) => {
                  const selected = plan.planVersionId === selectedId;
                  return (
                    <button
                      key={plan.planVersionId}
                      type="button"
                      onClick={() => {
                        setSelectedId(plan.planVersionId);
                        setCouponResult(null);
                      }}
                      className={`relative rounded-xl border-2 p-4 text-left transition ${
                        selected
                          ? 'border-primary bg-primary-light/60 shadow-card dark:border-primary-soft dark:bg-primary/15'
                          : 'border-slate-200 bg-white hover:border-primary/40 dark:border-slate-800 dark:bg-slate-900'
                      }`}
                    >
                      {plan.isRecommended && (
                        <span className="absolute -top-2.5 right-3 rounded-full bg-accent px-2.5 py-0.5 text-[10px] font-bold uppercase text-white">
                          Recommended
                        </span>
                      )}
                      <p className="text-sm font-bold">{plan.name}</p>
                      <p className="text-xs text-ink-muted dark:text-slate-400">
                        {plan.validityDays} days validity · Up to {plan.deviceLimit} devices
                      </p>
                      <div className="mt-3 flex items-baseline gap-2">
                        <span className="text-2xl font-extrabold">{formatINR(plan.pricePaise)}</span>
                        {plan.originalPricePaise > plan.pricePaise && (
                          <>
                            <span className="text-xs text-slate-400 line-through">
                              {formatINR(plan.originalPricePaise)}
                            </span>
                            <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-success dark:bg-emerald-900/40 dark:text-emerald-300">
                              {plan.discountPercent}% OFF
                            </span>
                          </>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Coupon & Wallet Card */}
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900 space-y-4">
                <div>
                  <label htmlFor="coupon-code" className="mb-1.5 flex items-center gap-1.5 text-xs font-bold">
                    <Tag className="h-3.5 w-3.5 text-primary" /> Apply Coupon Code
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="coupon-code"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                      placeholder="Enter code (e.g. SAVE10)"
                      className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm uppercase dark:border-slate-700 dark:bg-slate-800"
                    />
                    <button
                      type="button"
                      disabled={busy || !couponInput.trim()}
                      onClick={applyCoupon}
                      className="rounded-lg bg-secondary px-4 py-2 text-xs font-bold text-white hover:bg-secondary-light disabled:opacity-50 dark:bg-primary"
                    >
                      Apply
                    </button>
                  </div>
                  {couponResult && (
                    <p
                      className={`mt-1.5 text-xs font-semibold ${
                        couponResult.valid ? 'text-success dark:text-emerald-400' : 'text-danger dark:text-red-400'
                      }`}
                    >
                      {couponResult.message}
                    </p>
                  )}
                </div>

                {status && status.walletBalancePaise > 0 && (
                  <label className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-xs dark:border-slate-700">
                    <span className="flex items-center gap-2 font-semibold">
                      <Wallet className="h-4 w-4 text-accent" />
                      Use referral wallet credit (Available: {formatINR(status.walletBalancePaise)}, max 50%)
                    </span>
                    <input
                      type="checkbox"
                      checked={applyWallet}
                      onChange={(e) => setApplyWallet(e.target.checked)}
                      className="h-4 w-4 rounded accent-primary"
                    />
                  </label>
                )}

                {/* Order Summary */}
                <div className="space-y-2 border-t border-slate-100 pt-4 text-sm dark:border-slate-800">
                  <div className="flex justify-between">
                    <span className="text-ink-muted dark:text-slate-400">
                      {selectedPlan?.name || 'Plan price'}
                    </span>
                    <span className="font-semibold">{formatINR(selectedPlan?.pricePaise || 0)}</span>
                  </div>
                  {discountPaise > 0 && (
                    <div className="flex justify-between text-success dark:text-emerald-400">
                      <span>Coupon Discount</span>
                      <span className="font-semibold">−{formatINR(discountPaise)}</span>
                    </div>
                  )}
                  {walletUsed > 0 && (
                    <div className="flex justify-between text-accent dark:text-accent-soft">
                      <span>Wallet Credit</span>
                      <span className="font-semibold">−{formatINR(walletUsed)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-xs text-ink-muted dark:text-slate-400">
                    <span>GST ({catalog?.gstRatePercent ?? 18}% included)</span>
                    <span>{formatINR(gstIncluded)}</span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-3 text-lg font-extrabold dark:border-slate-700">
                    <span>Total Payable</span>
                    <span>{formatINR(finalPayable)}</span>
                  </div>
                </div>

                {(status?.renewalRuleText || catalog?.renewalRuleText) && (
                  <p className="rounded-lg bg-indigo-50 p-2.5 text-[11px] font-semibold text-primary dark:bg-indigo-950/30 dark:text-indigo-200">
                    Renewal Rule: {status?.renewalRuleText || catalog?.renewalRuleText}
                  </p>
                )}

                <button
                  type="button"
                  disabled={busy || !selectedPlan || status?.state === 'pending'}
                  onClick={handlePurchase}
                  className="hidden w-full items-center justify-center gap-2 rounded-xl bg-primary py-3.5 text-sm font-bold text-white shadow hover:bg-primary-dark disabled:opacity-50 sm:flex"
                >
                  <Crown className="h-4 w-4" />
                  {busy
                    ? 'Processing...'
                    : status?.state === 'expired'
                    ? `Renew Now · ${formatINR(finalPayable)}`
                    : `Buy ${selectedPlan?.name || 'Pass'} · ${formatINR(finalPayable)}`}
                </button>

                <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1 text-[10px] font-bold text-slate-500">
                  {['UPI QR', 'GPay', 'PhonePe', 'Paytm', 'VISA', 'Mastercard', 'RuPay', 'Amex', 'EMI', 'Netbanking', 'Wallets'].map((label) => (
                    <span key={label} className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {label}
                    </span>
                  ))}
                </div>
              </div>
            </section>
          </div>
        )}
      </div>

      {/* Sticky mobile purchase bar */}
      {selectedPlan && (
        <div className="fixed inset-x-0 bottom-14 z-20 flex items-center justify-between border-t border-slate-200 bg-white px-4 py-3 shadow-lg dark:border-slate-800 dark:bg-slate-900 sm:hidden">
          <div>
            <p className="text-xs text-ink-muted">{selectedPlan.name}</p>
            <p className="text-lg font-extrabold">{formatINR(finalPayable)}</p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={handlePurchase}
            className="rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-white"
          >
            {busy ? '...' : 'Buy Pass'}
          </button>
        </div>
      )}
    </AppShell>
  );
}
