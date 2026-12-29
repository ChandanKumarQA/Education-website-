'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, Copy, Share2, Wallet } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { authed, formatDateIST, formatINR, getAccessToken } from '@/services/api';

export default function ReferPage() {
  const [data, setData] = useState<any>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!getAccessToken()) return;
    authed<any>('/referrals/me').then(setData).catch(() => setData(null));
  }, []);

  const shareText = data
    ? `Prepare for SSC, Railways, Banking & UPSC on PrepArena! Use my referral code ${data.code} on signup.`
    : '';

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl space-y-6">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold">
            <Share2 className="h-6 w-6 text-primary" /> Refer & Earn
          </h1>
          <p className="text-sm text-ink-muted">Earn non-cash wallet credits after your friend&apos;s first paid Pass purchase (7-day refund hold).</p>
        </div>

        {!data ? (
          <div className="rounded-xl border border-slate-200 bg-white p-6 text-center shadow-card dark:border-slate-800 dark:bg-slate-900">
            <p className="text-sm">Sign in to view your unique referral code and wallet balance.</p>
            <Link href="/login" className="mt-3 inline-block rounded-lg bg-primary px-5 py-2 text-xs font-bold text-white">Sign in</Link>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                <p className="text-xs font-semibold text-ink-muted">Your Referral Code</p>
                <div className="mt-2 flex items-center gap-2">
                  <input readOnly value={data.code} className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-lg font-extrabold dark:border-slate-700 dark:bg-slate-800" />
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(data.code);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 2000);
                    }}
                    className="rounded-lg bg-primary px-3.5 py-2.5 text-xs font-bold text-white"
                  >
                    {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  </button>
                </div>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 inline-block rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white"
                >
                  Share on WhatsApp
                </a>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
                  <Wallet className="h-4 w-4 text-accent" /> Wallet Credit Balance
                </p>
                <p className="mt-2 text-3xl font-extrabold">{formatINR(data.walletBalancePaise)}</p>
                <p className="mt-1 text-xs text-ink-muted">
                  Reward: {formatINR(data.rewardPerReferralPaise)}/referral · Cap: {data.monthlyCap}/month
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
              <h2 className="mb-3 text-sm font-bold">Referral History</h2>
              {data.referrals?.length === 0 ? (
                <p className="text-xs text-ink-muted">No referrals yet. Share your code with friends!</p>
              ) : (
                <div className="space-y-2 text-xs">
                  {data.referrals.map((r: any) => (
                    <div key={r.id} className="flex items-center justify-between border-b border-slate-100 pb-2 last:border-0 dark:border-slate-800">
                      <span>{r.friendName} · {formatDateIST(r.createdAt)}</span>
                      <span className="font-bold capitalize">{r.status.replace('_', ' ')}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
