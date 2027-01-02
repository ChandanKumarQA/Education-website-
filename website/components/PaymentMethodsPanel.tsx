'use client';

import { useEffect, useState } from 'react';
import {
  Building2,
  Clock,
  CreditCard,
  Percent,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Wallet,
} from 'lucide-react';

export type PaymentMethodTab = 'upi' | 'card' | 'emi' | 'netbanking' | 'wallet';

interface PaymentMethodsPanelProps {
  amountPaise: number;
  selectedMethod: PaymentMethodTab;
  onSelectMethod: (m: PaymentMethodTab) => void;
  selectedBank?: string;
  onSelectBank?: (b: string) => void;
  selectedWallet?: string;
  onSelectWallet?: (w: string) => void;
  upiId?: string;
  onUpiIdChange?: (v: string) => void;
  isDemoQr?: boolean;
  showTimer?: boolean;
}

const METHOD_TABS: Array<{
  id: PaymentMethodTab;
  label: string;
  badge: string;
  icon: React.ComponentType<{ className?: string }>;
  pills: string[];
}> = [
  {
    id: 'upi',
    label: 'UPI',
    badge: 'GPay · PhonePe · Paytm',
    icon: Smartphone,
    pills: ['GPay', 'PhonePe', 'Paytm', 'BHIM'],
  },
  {
    id: 'card',
    label: 'Cards',
    badge: 'Credit & Debit Cards',
    icon: CreditCard,
    pills: ['VISA', 'MC', 'RuPay', 'AMEX'],
  },
  {
    id: 'emi',
    label: 'EMI',
    badge: 'Card & Cardless EMI',
    icon: Percent,
    pills: ['3M', '6M', '9M', '12M'],
  },
  {
    id: 'netbanking',
    label: 'Netbanking',
    badge: '50+ Indian Banks',
    icon: Building2,
    pills: ['SBI', 'ICICI', 'HDFC', 'Axis'],
  },
  {
    id: 'wallet',
    label: 'Wallet',
    badge: 'Amazon · PhonePe · MobiKwik',
    icon: Wallet,
    pills: ['Amz', 'PP', 'MK', 'Airtel'],
  },
];

const UPI_APPS = [
  { name: 'Google Pay', bg: 'bg-blue-50 text-blue-700 border-blue-200' },
  { name: 'PhonePe', bg: 'bg-purple-50 text-purple-700 border-purple-200' },
  { name: 'Paytm', bg: 'bg-sky-50 text-sky-700 border-sky-200' },
  { name: 'CRED UPI', bg: 'bg-slate-900 text-white border-slate-800' },
  { name: 'Amazon Pay', bg: 'bg-amber-50 text-amber-800 border-amber-200' },
  { name: 'BHIM', bg: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
];

const BANKS = ['SBI', 'HDFC Bank', 'ICICI Bank', 'Axis Bank', 'Kotak Mahindra', 'PNB', 'Bank of Baroda', 'Canara Bank'];
const WALLETS = ['Amazon Pay', 'PhonePe Wallet', 'MobiKwik', 'Airtel Payments Bank', 'Freecharge', 'Paytm Wallet'];

export default function PaymentMethodsPanel({
  amountPaise,
  selectedMethod,
  onSelectMethod,
  selectedBank = 'SBI',
  onSelectBank,
  selectedWallet = 'Amazon Pay',
  onSelectWallet,
  upiId = '',
  onUpiIdChange,
  isDemoQr = true,
  showTimer = true,
}: PaymentMethodsPanelProps) {
  const [secondsLeft, setSecondsLeft] = useState(12 * 60);

  useEffect(() => {
    if (!showTimer) return;
    const t = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [showTimer]);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');
  const amountRupees = Math.max(0, Math.round(amountPaise / 100));

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
      {/* Available Offers / Info Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/40">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-bold text-ink dark:text-white">Payment Options</span>
          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
            UPI · Cards · EMI · Netbanking · Wallet
          </span>
        </div>
        {showTimer && (
          <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 font-mono text-[11px] font-bold text-slate-700 shadow-sm dark:bg-slate-900 dark:text-slate-200">
            <Clock className="h-3.5 w-3.5 text-primary" /> {mins}:{secs}
          </span>
        )}
      </div>

      {/* 2-Column Razorpay-Style Layout */}
      <div className="grid grid-cols-1 md:grid-cols-12">
        {/* Left: Payment Method Tabs */}
        <div className="border-b border-slate-100 bg-sky-50/60 p-2 dark:border-slate-800 dark:bg-slate-950/40 md:col-span-5 md:border-b-0 md:border-r">
          {METHOD_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = selectedMethod === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectMethod(tab.id)}
                className={`mb-1 flex w-full items-center justify-between gap-2 rounded-xl px-3.5 py-3 text-left transition last:mb-0 ${
                  active
                    ? 'bg-white shadow-sm ring-1 ring-primary/30 dark:bg-slate-900'
                    : 'hover:bg-white/70 dark:hover:bg-slate-900/50'
                }`}
              >
                <div className="min-w-0">
                  <p className={`flex items-center gap-2 text-sm font-bold ${active ? 'text-primary' : 'text-ink dark:text-slate-100'}`}>
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{tab.label}</span>
                  </p>
                  <p className="mt-0.5 truncate rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                    {tab.badge}
                  </p>
                </div>
                <div className="hidden shrink-0 items-center -space-x-1 sm:flex">
                  {tab.pills.map((p) => (
                    <span
                      key={p}
                      className="rounded-full border border-slate-200 bg-white px-1.5 py-0.5 text-[8px] font-extrabold text-slate-700 shadow-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      {p}
                    </span>
                  ))}
                </div>
              </button>
            );
          })}
        </div>

        {/* Right: Active Payment Method Details */}
        <div className="p-5 md:col-span-7">
          {selectedMethod === 'upi' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold">UPI QR &amp; Apps</h3>
                <span className="text-[11px] font-semibold text-ink-muted">Instant Confirmation</span>
              </div>

              <div className="flex flex-col items-center gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/40 sm:flex-row">
                <div className="shrink-0 rounded-xl border border-dashed border-primary/40 bg-white p-2.5 text-center">
                  <svg width="112" height="112" viewBox="0 0 150 150" className="mx-auto text-secondary" aria-label="Demo UPI QR Preview">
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
                </div>

                <div className="space-y-2.5 text-center sm:text-left">
                  <p className="text-xs font-bold text-ink dark:text-white">Scan with any UPI App</p>
                  <div className="flex flex-wrap justify-center gap-1.5 sm:justify-start">
                    {UPI_APPS.map((a) => (
                      <span key={a.name} className={`rounded-lg border px-2 py-1 text-[10px] font-bold ${a.bg}`}>
                        {a.name}
                      </span>
                    ))}
                  </div>
                  {isDemoQr && (
                    <p className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                      <ShieldAlert className="h-3 w-3 shrink-0" />
                      Preview QR — live QR generated inside Razorpay
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold text-ink-muted">Or pay via UPI ID / VPA</label>
                <input
                  value={upiId}
                  onChange={(e) => onUpiIdChange?.(e.target.value)}
                  placeholder="yourname@oksbi / mobile@ybl"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold outline-none focus:border-primary dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>
          )}

          {selectedMethod === 'card' && (
            <div className="space-y-4">
              <h3 className="text-sm font-extrabold">Credit / Debit Cards</h3>
              <div className="flex flex-wrap gap-2">
                {['VISA', 'Mastercard', 'RuPay', 'American Express'].map((net) => (
                  <span key={net} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-extrabold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    {net}
                  </span>
                ))}
              </div>
              <div className="rounded-xl border border-indigo-100 bg-indigo-50/70 p-4 text-xs leading-relaxed text-indigo-900 dark:border-indigo-900/50 dark:bg-indigo-950/30 dark:text-indigo-200">
                <p className="flex items-center gap-1.5 font-bold">
                  <ShieldCheck className="h-4 w-4 text-primary" /> PCI-DSS Encrypted Card Entry
                </p>
                <p className="mt-1">
                  For your security, EngineersGuru never collects or stores card numbers, CVV, or PIN on our servers. Clicking proceed opens Razorpay&apos;s encrypted card checkout when live keys are configured.
                </p>
              </div>
            </div>
          )}

          {selectedMethod === 'emi' && (
            <div className="space-y-4">
              <h3 className="text-sm font-extrabold">EMI Options (Indicative)</h3>
              <p className="text-xs text-ink-muted">
                Credit Card, Debit Card &amp; Cardless EMI plans are provided directly by Razorpay partners at checkout.
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                {[3, 6, 9, 12].map((m) => (
                  <div key={m} className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800">
                    <p className="text-[11px] font-bold text-ink-muted">{m} Months Plan</p>
                    <p className="mt-0.5 text-base font-extrabold text-ink dark:text-white">
                      ₹{amountRupees > 0 ? Math.ceil(amountRupees / m).toLocaleString('en-IN') : 0}
                      <span className="text-[10px] font-semibold text-ink-muted"> / mo*</span>
                    </p>
                  </div>
                ))}
              </div>
              <p className="text-[10px] text-ink-muted">
                *Indicative principal estimate. Bank interest rates, minimum order amount, and eligibility are confirmed live inside Razorpay Checkout.
              </p>
            </div>
          )}

          {selectedMethod === 'netbanking' && (
            <div className="space-y-4">
              <h3 className="text-sm font-extrabold">Select Your Bank (Netbanking)</h3>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {BANKS.map((bank) => {
                  const active = selectedBank === bank;
                  return (
                    <button
                      key={bank}
                      type="button"
                      onClick={() => onSelectBank?.(bank)}
                      className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                        active
                          ? 'border-primary bg-primary/10 text-primary'
                          : 'border-slate-200 bg-slate-50 text-ink hover:border-primary/40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
                      }`}
                    >
                      {bank}
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-ink-muted">All other Indian banks are also selectable inside Razorpay Checkout.</p>
            </div>
          )}

          {selectedMethod === 'wallet' && (
            <div className="space-y-4">
              <h3 className="text-sm font-extrabold">Select Digital Wallet</h3>
              <div className="grid grid-cols-2 gap-2">
                {WALLETS.map((w) => {
                  const active = selectedWallet === w;
                  return (
                    <button
                      key={w}
                      type="button"
                      onClick={() => onSelectWallet?.(w)}
                      className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                        active
                          ? 'border-primary bg-primary/10 text-primary'
                          : 'border-slate-200 bg-slate-50 text-ink hover:border-primary/40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
                      }`}
                    >
                      <Wallet className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{w}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
