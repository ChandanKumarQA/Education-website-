'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Award,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Gift,
  HelpCircle,
  IndianRupee,
  Mail,
  Send,
  Share2,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
  Wallet,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import { api, authed, formatDateIST, formatINR, getAccessToken } from '@/services/api';

interface LeaderRow {
  rank: number;
  name: string;
  signups: number;
  cashbackPaise: number;
  points: number;
  isMe?: boolean;
}

const DEFAULT_MILESTONES = [
  { referrals: 2, bonusRupees: 50 },
  { referrals: 5, bonusRupees: 100 },
  { referrals: 25, bonusRupees: 250 },
  { referrals: 100, bonusRupees: 600 },
  { referrals: 300, bonusRupees: 2000 },
  { referrals: 750, bonusRupees: 3000 },
];

export default function ReferPage() {
  const [data, setData] = useState<any>(null);
  const [leaderboard, setLeaderboard] = useState<{ leaders: LeaderRow[]; me: LeaderRow | null }>({ leaders: [], me: null });
  const [loggedIn, setLoggedIn] = useState(false);

  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [upiInput, setUpiInput] = useState('');
  const [savingUpi, setSavingUpi] = useState(false);
  const [inviteContact, setInviteContact] = useState('');
  const [inviting, setInviting] = useState(false);

  const [showUpiHelp, setShowUpiHelp] = useState(false);
  const [showTerms, setShowTerms] = useState(false);
  const [showContestTerms, setShowContestTerms] = useState(false);

  const [toast, setToast] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  }

  async function loadAll() {
    const hasToken = Boolean(getAccessToken());
    setLoggedIn(hasToken);
    try {
      const lb = hasToken
        ? await authed<{ leaders: LeaderRow[]; me: LeaderRow | null }>('/referrals/leaderboard')
        : await api<{ leaders: LeaderRow[]; me: LeaderRow | null }>('/referrals/leaderboard');
      setLeaderboard({ leaders: lb?.leaders || [], me: lb?.me || null });
    } catch {
      setLeaderboard({ leaders: [], me: null });
    }
    if (hasToken) {
      try {
        const res = await authed<any>('/referrals/me');
        setData(res);
        setUpiInput(res?.upiId || '');
      } catch {
        setData(null);
      }
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function saveUpi(e: React.FormEvent) {
    e.preventDefault();
    setSavingUpi(true);
    setErr(null);
    try {
      const res = await authed<any>('/referrals/upi', {
        method: 'PUT',
        body: JSON.stringify({ upiId: upiInput }),
      });
      setData((prev: any) => ({ ...prev, upiId: res.upiId, upiVerified: res.verified, upiUpdatedAt: res.updatedAt }));
      notify('UPI ID saved to your EngineersGuru profile.');
    } catch (e: any) {
      setErr(e.message || 'Could not save UPI ID');
    } finally {
      setSavingUpi(false);
    }
  }

  async function submitInvite(e: React.FormEvent) {
    e.preventDefault();
    setInviting(true);
    setErr(null);
    try {
      const res = await authed<any>('/referrals/invite', {
        method: 'POST',
        body: JSON.stringify({ contact: inviteContact }),
      });
      setInviteContact('');
      setData((prev: any) => ({ ...prev, invites: [res.invite, ...(prev?.invites || [])] }));
      notify('Invite logged! Share your invite link or WhatsApp message below so your friend signs up with your code.');
    } catch (e: any) {
      setErr(e.message || 'Could not save invite');
    } finally {
      setInviting(false);
    }
  }

  const inviteLink = data?.inviteLink || '';
  const code = data?.code || '';
  const shareText = data
    ? `Prepare for SSC JE, RRB JE, GATE, Railways & Govt. exams on EngineersGuru! Use my referral code ${code} and get up to 12% OFF on your first purchase: ${inviteLink}`
    : '';
  const milestones: Array<{ referrals: number; bonusRupees: number }> = data?.contest?.milestones || DEFAULT_MILESTONES;

  function copy(value: string, which: 'code' | 'link') {
    navigator.clipboard?.writeText(value);
    if (which === 'code') {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } else {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  }

  return (
    <AppShell>
      <div className="space-y-6 pb-10">
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl bg-secondary px-4 py-3 text-xs font-semibold text-white shadow-xl">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" /> {toast}
          </div>
        )}

        {/* Hero Banner */}
        <section className="overflow-hidden rounded-2xl bg-gradient-to-br from-primary via-indigo-700 to-emerald-600 p-6 text-white shadow-lg sm:p-8">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-2xl space-y-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-[11px] font-bold uppercase tracking-wider">
                <Sparkles className="h-3.5 w-3.5" /> EngineersGuru Refer &amp; Earn
              </span>
              <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
                Learn Together. Earn Together.
              </h1>
              <p className="text-sm leading-relaxed text-indigo-50">
                Invite your friends to join EngineersGuru and help them purchase any Pass, course, or book using your referral code.
                Your friend gets up to <strong>12% OFF</strong> on their first purchase, and you earn up to{' '}
                <strong>10% cashback / credits</strong> on every eligible referral.
              </p>
            </div>

            {loggedIn && data ? (
              <div className="grid shrink-0 grid-cols-2 gap-3 sm:min-w-[260px]">
                <div className="rounded-xl bg-white/15 p-3.5 backdrop-blur">
                  <p className="flex items-center gap-1 text-[10px] font-bold uppercase text-indigo-100">
                    <Wallet className="h-3.5 w-3.5" /> Wallet Credits
                  </p>
                  <p className="mt-1 text-xl font-black">{formatINR(data.walletBalancePaise || 0)}</p>
                </div>
                <div className="rounded-xl bg-white/15 p-3.5 backdrop-blur">
                  <p className="flex items-center gap-1 text-[10px] font-bold uppercase text-indigo-100">
                    <Users className="h-3.5 w-3.5" /> Signups
                  </p>
                  <p className="mt-1 text-xl font-black">{data.signupsCount || 0}</p>
                </div>
                <div className="col-span-2 rounded-xl bg-white/15 p-3.5 backdrop-blur">
                  <p className="flex items-center gap-1 text-[10px] font-bold uppercase text-indigo-100">
                    <IndianRupee className="h-3.5 w-3.5" /> Total Earned Cashback
                  </p>
                  <p className="mt-1 text-2xl font-black">{formatINR(data.totalCashbackPaise || 0)}</p>
                </div>
              </div>
            ) : (
              <div className="shrink-0">
                <Link
                  href="/login?next=/refer"
                  className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-extrabold text-primary shadow hover:bg-indigo-50"
                >
                  Login to Get Your Referral Code
                </Link>
              </div>
            )}
          </div>
        </section>

        {err && <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs font-semibold text-danger">{err}</div>}

        {/* Invite & Share + UPI Payout Profile */}
        {loggedIn && data && (
          <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Left: Invite Code, Link, Share & Email/Mobile Invite */}
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
              <h2 className="flex items-center gap-2 text-base font-extrabold">
                <Share2 className="h-5 w-5 text-primary" /> Invite Your Friends
              </h2>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-ink-muted">Your Invite Code</label>
                  <div className="flex gap-2">
                    <input
                      readOnly
                      value={code}
                      className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-base font-black tracking-wider dark:border-slate-700 dark:bg-slate-800"
                    />
                    <button
                      type="button"
                      onClick={() => copy(code, 'code')}
                      className="rounded-xl bg-primary px-3.5 text-xs font-bold text-white hover:bg-primary-dark"
                      aria-label="Copy referral code"
                    >
                      {copiedCode ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-ink-muted">Your Invite Link</label>
                  <div className="flex gap-2">
                    <input
                      readOnly
                      value={inviteLink}
                      className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
                    />
                    <button
                      type="button"
                      onClick={() => copy(inviteLink, 'link')}
                      className="rounded-xl bg-slate-900 px-3.5 text-xs font-bold text-white hover:bg-slate-700 dark:bg-slate-700"
                      aria-label="Copy invite link"
                    >
                      {copiedLink ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  <Send className="h-3.5 w-3.5" /> Share on WhatsApp
                </a>
                <a
                  href={`https://t.me/share/url?url=${encodeURIComponent(inviteLink)}&text=${encodeURIComponent(shareText)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white hover:bg-sky-700"
                >
                  <Send className="h-3.5 w-3.5" /> Telegram
                </a>
                <a
                  href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(inviteLink)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2 text-xs font-bold text-white hover:bg-blue-800"
                >
                  <Share2 className="h-3.5 w-3.5" /> Facebook
                </a>
              </div>

              <form onSubmit={submitInvite} className="space-y-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                <label className="flex items-center gap-1.5 text-xs font-bold">
                  <Mail className="h-4 w-4 text-primary" /> Email / Mobile Invite
                </label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    required
                    value={inviteContact}
                    onChange={(e) => setInviteContact(e.target.value)}
                    placeholder="Enter friend's email or 10-digit mobile number"
                    className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                  />
                  <button
                    type="submit"
                    disabled={inviting}
                    className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white hover:bg-primary-dark disabled:opacity-60"
                  >
                    {inviting ? 'Saving...' : 'Send / Log Invite'}
                  </button>
                </div>
                <p className="text-[11px] text-ink-muted">
                  Automated SMS/email dispatch &amp; Gmail contact import activate once SMS/Email/Google Contacts credentials are connected. Saved invites stay tracked below.
                </p>
              </form>
            </div>

            {/* Right: UPI ID Payout Card */}
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
              <div>
                <h2 className="flex items-center gap-2 text-base font-extrabold">
                  <IndianRupee className="h-5 w-5 text-emerald-600" /> Your UPI ID
                </h2>
                <p className="mt-0.5 text-xs text-ink-muted">
                  Save your UPI ID to receive eligible referral cashback directly in your bank account.
                </p>
              </div>

              <form onSubmit={saveUpi} className="space-y-3">
                <input
                  required
                  value={upiInput}
                  onChange={(e) => setUpiInput(e.target.value)}
                  placeholder="example@oksbi / mobile@ybl / name@paytm"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold dark:border-slate-700 dark:bg-slate-800"
                />
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="submit"
                    disabled={savingUpi}
                    className="rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
                  >
                    {savingUpi ? 'Saving...' : data.upiId ? 'Update UPI ID' : 'Save UPI ID'}
                  </button>
                  {data.upiId && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                      <ShieldCheck className="h-3 w-3" /> {data.upiVerified ? 'Verified' : 'Saved'}
                    </span>
                  )}
                </div>
              </form>

              <p className="rounded-xl bg-amber-50 p-3 text-[11px] leading-relaxed text-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
                <strong>Note:</strong> Your UPI ID is stored securely in EngineersGuru&apos;s PostgreSQL database. Automated bank payout transfers &amp; UPI verification run once live payout credentials (RazorpayX) are configured.
              </p>

              <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowUpiHelp((v) => !v)}
                  className="flex w-full items-center justify-between text-xs font-bold text-primary"
                >
                  <span className="flex items-center gap-1.5">
                    <HelpCircle className="h-4 w-4" /> How to find your UPI ID?
                  </span>
                  <ChevronDown className={`h-4 w-4 transition-transform ${showUpiHelp ? 'rotate-180' : ''}`} />
                </button>
                {showUpiHelp && (
                  <ul className="mt-2.5 space-y-1.5 text-[11px] text-ink-muted">
                    <li>• <strong>Google Pay:</strong> Tap your profile photo → see UPI ID below your name (e.g. name@okaxis).</li>
                    <li>• <strong>PhonePe:</strong> Tap profile photo → My UPI IDs (e.g. mobile@ybl).</li>
                    <li>• <strong>Paytm:</strong> Tap profile icon → copy the UPI ID displayed under your QR code.</li>
                  </ul>
                )}
              </div>
            </div>
          </section>
        )}

        {/* How it Works */}
        <section className="space-y-3">
          <h2 className="text-lg font-extrabold">How it Works?</h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {[
              {
                step: '1',
                title: 'Invite Friends',
                desc: 'Verify your phone, save your UPI ID, and share your referral code or link. Your friends get up to 12% OFF on their first EngineersGuru purchase.',
              },
              {
                step: '2',
                title: 'You Earn Cashback',
                desc: 'When a new friend buys their first product using your code, earn 10% on EngineersGuru Pass, 10% on Courses, and 5% on Books.',
              },
              {
                step: '3',
                title: 'Refer More, Earn More',
                desc: 'Keep referring friends across WhatsApp, Telegram, and college groups to climb the leaderboard and unlock monthly milestone bonuses.',
              },
            ].map((item) => (
              <div
                key={item.step}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary text-sm font-black text-white">
                  {item.step}
                </span>
                <h3 className="mt-3 text-sm font-extrabold">{item.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-ink-muted">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Current Contest & Extra Incentive Milestones */}
        <section className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-5 shadow-card dark:border-indigo-900/50 dark:bg-indigo-950/20 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-0.5 text-[10px] font-bold uppercase text-white">
                <Gift className="h-3 w-3" /> Current Contest
              </span>
              <h2 className="mt-2 text-lg font-extrabold text-ink dark:text-white">
                {data?.contest?.title || 'Earn upto 10% Cashback for every referral purchase on EngineersGuru'}
              </h2>
              <p className="mt-1 text-xs text-ink-muted">
                Contest Period: {data?.contest?.period || '12:00 PM, 01 Dec, 2026 – 11:59 PM, 31 Dec, 2026'} · Max extra incentive: <strong>₹6,000 / month</strong>
              </p>
            </div>
            <div className="flex flex-wrap gap-2 text-xs font-bold">
              <span className="rounded-lg bg-white px-3 py-1.5 shadow-sm dark:bg-slate-900">10% Pass</span>
              <span className="rounded-lg bg-white px-3 py-1.5 shadow-sm dark:bg-slate-900">10% Courses</span>
              <span className="rounded-lg bg-white px-3 py-1.5 shadow-sm dark:bg-slate-900">5% Books</span>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            {milestones.map((m) => (
              <div key={m.referrals} className="rounded-xl border border-indigo-100 bg-white p-3 text-center dark:border-slate-800 dark:bg-slate-900">
                <p className="text-[10px] font-bold uppercase text-ink-muted">{m.referrals}th Referral</p>
                <p className="mt-1 text-lg font-black text-emerald-600">+₹{m.bonusRupees}</p>
                <p className="text-[10px] text-ink-muted">Extra Bonus</p>
              </div>
            ))}
          </div>
        </section>

        {/* Contest Leaderboard (100% Real PostgreSQL Data — Zero Fabricated Rankings!) */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-base font-extrabold">
                <Trophy className="h-5 w-5 text-amber-500" /> Contest Leaderboard
              </h2>
              <p className="text-[11px] text-ink-muted">Live standings computed directly from verified EngineersGuru referral records.</p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800">
                <tr>
                  <th className="px-4 py-2.5 font-bold">Rank</th>
                  <th className="px-4 py-2.5 font-bold">Name</th>
                  <th className="px-4 py-2.5 font-bold">Signups</th>
                  <th className="px-4 py-2.5 font-bold">Cashback</th>
                  <th className="px-4 py-2.5 font-bold">Points</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {leaderboard.leaders.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-ink-muted">
                      No contest referrals recorded yet — be the first to reach #1 on EngineersGuru!
                    </td>
                  </tr>
                ) : (
                  leaderboard.leaders.map((row) => (
                    <tr key={`${row.rank}-${row.name}`} className={row.isMe ? 'bg-primary/10 font-bold' : ''}>
                      <td className="px-4 py-3 font-extrabold">#{row.rank}</td>
                      <td className="px-4 py-3 font-semibold">{row.name}</td>
                      <td className="px-4 py-3">{row.signups}</td>
                      <td className="px-4 py-3 font-semibold text-emerald-600">{formatINR(row.cashbackPaise)}</td>
                      <td className="px-4 py-3">{row.points}</td>
                    </tr>
                  ))
                )}
                {loggedIn && leaderboard.me && !leaderboard.leaders.some((x) => x.isMe) && (
                  <tr className="bg-primary/10 font-bold">
                    <td className="px-4 py-3">#{leaderboard.me.rank}</td>
                    <td className="px-4 py-3">You</td>
                    <td className="px-4 py-3">{leaderboard.me.signups}</td>
                    <td className="px-4 py-3 text-emerald-600">{formatINR(leaderboard.me.cashbackPaise)}</td>
                    <td className="px-4 py-3">{leaderboard.me.points}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Proven Methods to Get Referrals */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <h2 className="flex items-center gap-2 text-base font-extrabold">
            <Award className="h-5 w-5 text-primary" /> Proven Methods to Get Referrals
          </h2>
          <ul className="mt-3 grid grid-cols-1 gap-2.5 text-xs text-ink-muted sm:grid-cols-2">
            <li className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800">1. Share your Referral link on your social accounts — posts, reels &amp; stories.</li>
            <li className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800">2. Post inside WhatsApp &amp; Telegram study groups (especially college &amp; coaching groups).</li>
            <li className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800">3. Send a WhatsApp broadcast to classmates preparing for SSC JE, RRB JE, or GATE.</li>
            <li className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800">4. Share helpful notes along with your referral discount link on Facebook exam groups.</li>
          </ul>
        </section>

        {/* Invited Friends & Referral Status */}
        {loggedIn && data && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-3 text-base font-extrabold">Invited Friends &amp; Status</h2>
            {(data.referrals?.length || 0) === 0 && (data.invites?.length || 0) === 0 ? (
              <div className="rounded-xl bg-slate-50 p-6 text-center dark:bg-slate-800">
                <p className="text-sm font-bold">You haven&apos;t invited any of your friends yet</p>
                <p className="mt-1 text-xs text-ink-muted">Invited friends and their referral status will appear here.</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
                {(data.referrals || []).map((r: any) => (
                  <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <span>
                      <strong>{r.friendName}</strong> · Signed up {formatDateIST(r.createdAt)}
                    </span>
                    <span className="flex items-center gap-2">
                      {Number(r.rewardPaise) > 0 && <span className="font-bold text-emerald-600">{formatINR(r.rewardPaise)}</span>}
                      <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[10px] font-bold uppercase text-primary">
                        {String(r.status).replace(/_/g, ' ')}
                      </span>
                    </span>
                  </div>
                ))}
                {(data.invites || []).map((inv: any) => (
                  <div key={inv.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <span>
                      <strong>{inv.contact}</strong> · Invited via {inv.channel} on {formatDateIST(inv.createdAt)}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {inv.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Terms & Conditions + Contest T&C (Original EngineersGuru copy) */}
        <section className="space-y-3">
          <div className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setShowTerms((v) => !v)}
              className="flex w-full items-center justify-between px-5 py-4 text-left text-sm font-extrabold"
            >
              <span>Terms and Conditions</span>
              <ChevronDown className={`h-4 w-4 transition-transform ${showTerms ? 'rotate-180' : ''}`} />
            </button>
            {showTerms && (
              <div className="space-y-3 border-t border-slate-100 px-5 py-4 text-xs leading-relaxed text-ink-muted dark:border-slate-800">
                <p><strong>Definitions:</strong> <em>Referrer</em> invites a friend using their referral code or link. <em>Referred Friend</em> registers using that code/link. A <em>Successful Referral</em> occurs when the Referred Friend completes an eligible online purchase on EngineersGuru.</p>
                <ul className="list-disc space-y-1.5 pl-4">
                  <li>Only purchases completed online with the referrer&apos;s code/link applied before checkout qualify for cashback/credits.</li>
                  <li>Eligible cashback is transferred to the referrer&apos;s latest saved UPI ID after the refund-hold/verification window (24 hours to 4 days) once live payout disbursement is enabled.</li>
                  <li>If a referrer has not saved or updated a valid UPI ID or a transfer fails, the referrer has 28 days from the transaction date to update their UPI details and 30 days to raise a query at <a href="mailto:support@preparena.in" className="font-semibold text-primary underline">support@preparena.in</a>.</li>
                  <li>Only the first referrer who invited the user is eligible for referral rewards. Multiple subsequent codes do not stack.</li>
                  <li>Fraudulent activity (self-referrals, fake accounts, paid ads bidding on EngineersGuru keywords) leads to immediate disqualification.</li>
                  <li>EngineersGuru reserves the right to modify reward rates, contest terms, or close the program at any time.</li>
                </ul>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setShowContestTerms((v) => !v)}
              className="flex w-full items-center justify-between px-5 py-4 text-left text-sm font-extrabold"
            >
              <span>Contest T&amp;C</span>
              <ChevronDown className={`h-4 w-4 transition-transform ${showContestTerms ? 'rotate-180' : ''}`} />
            </button>
            {showContestTerms && (
              <div className="space-y-2 border-t border-slate-100 px-5 py-4 text-xs leading-relaxed text-ink-muted dark:border-slate-800">
                <p><strong>Contest Period:</strong> 12:00 PM, 01 Dec, 2026 – 11:59 PM, 31 Dec, 2026.</p>
                <p><strong>Reward &amp; Discount Rates:</strong> On a new user&apos;s first purchase via your referral code, you earn 10% on EngineersGuru Pass, 10% on Courses, and 5% on Books. Your friend gets 12% OFF on Pass, 10% OFF on Courses, and 5% OFF on Books.</p>
                <p><strong>Extra Incentive Milestones:</strong> ₹50 on 2nd referral · ₹100 on 5th · ₹250 on 25th · ₹600 on 100th · ₹2,000 on 300th · ₹3,000 on 750th (maximum extra monthly incentive: ₹6,000). Eligible rewards are settled within 15 days after the contest ends.</p>
                <p>EngineersGuru employees, relatives, and backend agency partners are not eligible for contest incentives.</p>
              </div>
            )}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
