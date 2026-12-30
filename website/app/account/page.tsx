'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Crown,
  GraduationCap,
  LogOut,
  Receipt,
  Settings,
  Smartphone,
  Trash2,
  User,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import { api, authed, clearSession, formatDateIST, formatINR, getAccessToken } from '@/services/api';

type ProfileTab = 'profile' | 'exams' | 'account' | 'pass';

export default function AccountPage() {
  const [tab, setTab] = useState<ProfileTab>('profile');
  const [me, setMe] = useState<any>(null);
  const [pass, setPass] = useState<any>(null);
  const [catalog, setCatalog] = useState<any>(null);
  const [examSel, setExamSel] = useState<any>(null);
  const [devices, setDevices] = useState<any[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [showBenefits, setShowBenefits] = useState(false);
  const [showTxn, setShowTxn] = useState(false);

  async function load() {
    if (!getAccessToken()) return;
    const [m, p, cat, es, d] = await Promise.all([
      authed<any>('/me').catch(() => null),
      authed<any>('/pass/me').catch(() => null),
      api<any>('/pass/plans').catch(() => null),
      authed<any>('/exam-selection/me').catch(() => null),
      authed<any[]>('/auth/devices').catch(() => []),
    ]);
    setMe(m);
    setPass(p);
    setCatalog(cat);
    setExamSel(es);
    setDevices(d || []);
  }

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get('tab');
    if (q === 'profile' || q === 'exams' || q === 'account' || q === 'pass') setTab(q);
    load();
  }, []);

  async function logoutAll() {
    await authed('/auth/logout-all', { method: 'POST' }).catch(() => null);
    clearSession();
    window.location.href = '/login';
  }

  async function deleteAccount() {
    const res = await authed<any>('/auth/delete-account', {
      method: 'POST',
      body: JSON.stringify({ reason: 'User requested from account settings' }),
    }).catch((e) => ({ message: e.message }));
    setMsg(res?.message || 'Account deletion request submitted.');
  }

  if (!getAccessToken() || !me) {
    return (
      <AppShell>
        <div className="mx-auto max-w-md rounded-xl border border-slate-200 bg-white p-6 text-center shadow-card dark:border-slate-800 dark:bg-slate-900">
          <User className="mx-auto h-10 w-10 text-primary" />
          <h1 className="mt-2 text-lg font-bold">Sign in to manage your account</h1>
          <Link href="/login" className="mt-4 inline-block rounded-lg bg-primary px-5 py-2.5 text-xs font-bold text-white">
            Sign in / Register
          </Link>
        </div>
      </AppShell>
    );
  }

  const sub = pass?.subscription;
  const isActive = pass?.state === 'active' || pass?.state === 'expiring' || pass?.state === 'grace';
  const isExpired = pass?.state === 'expired';
  const totalValidity = Number(sub?.validityDays || 365);
  const daysLeft = Number(pass?.daysLeft || 0);
  const pctLeft = isActive ? Math.min(100, Math.max(0, Math.round((daysLeft / Math.max(1, totalValidity)) * 100))) : 0;

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold">Profile Settings</h1>
            <p className="text-xs text-ink-muted">Manage your profile, selected exams, devices, and Pass subscription.</p>
          </div>
          {pass?.statusLabel && (
            <span className={`rounded-full px-3 py-1 text-xs font-bold ${isActive ? 'bg-emerald-100 text-success' : isExpired ? 'bg-red-100 text-danger' : 'bg-slate-100 text-slate-700'}`}>
              Pass: {pass.statusLabel}
            </span>
          )}
        </div>

        {/* Exact 4 Tabs: Profile | Your Exams | Account | Pass */}
        <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
          {[
            ['profile', 'Profile', User],
            ['exams', 'Your Exams', GraduationCap],
            ['account', 'Account', Settings],
            ['pass', 'Pass', Crown],
          ].map(([k, label, Icon]: any) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
                tab === k
                  ? 'bg-primary text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-ink hover:border-primary dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
              }`}
            >
              <Icon className="h-4 w-4" /> {label}
            </button>
          ))}
        </div>

        {msg && <p className="rounded-lg bg-amber-50 p-3 text-xs font-semibold text-warning">{msg}</p>}

        {/* TAB 1: PROFILE */}
        {tab === 'profile' && (
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900 space-y-2">
            <h2 className="text-sm font-bold text-primary">Student Details</h2>
            <p className="text-2xl font-black">{me.fullName}</p>
            <p className="text-sm text-ink-muted">{me.email || '—'} · {me.mobile || 'No mobile linked'}</p>
            <p className="text-xs text-ink-muted">Role: <strong className="uppercase">{me.role}</strong> · City: <strong>{me.city || 'Not set'}</strong></p>
          </div>
        )}

        {/* TAB 2: YOUR EXAMS */}
        {tab === 'exams' && (
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-6 shadow-card dark:border-indigo-900 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-primary">My Selected Exam</h2>
                <p className="mt-1 text-xl font-black">
                  {examSel?.primaryExam
                    ? `${examSel.primaryExam.examName}${examSel.primaryExam.branchCode ? ` (${examSel.primaryExam.branchCode})` : ''}`
                    : 'No exam selected yet'}
                </p>
                {(examSel?.selectedExams || []).length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {examSel.selectedExams.map((se: any) => (
                      <button
                        key={se.id}
                        type="button"
                        onClick={async () => {
                          await authed('/exam-selection/me/switch', {
                            method: 'PUT',
                            body: JSON.stringify({ selectionId: se.id }),
                          });
                          load();
                        }}
                        className={`rounded-full px-3 py-1 text-xs font-bold ${
                          se.isPrimary ? 'bg-primary text-white' : 'border border-primary/30 bg-white text-primary'
                        }`}
                      >
                        {se.examShort || se.examName}{se.branchCode ? ` ${se.branchCode}` : ''}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex gap-2">
                <Link href="/select-exam" className="rounded-lg bg-primary px-4 py-2 text-xs font-bold text-white">Change Exam</Link>
                <Link href="/select-exam?mode=add" className="rounded-lg border border-primary bg-white px-4 py-2 text-xs font-bold text-primary">Add Another Exam</Link>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: ACCOUNT */}
        {tab === 'account' && (
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
              <h2 className="mb-3 flex items-center gap-1.5 text-sm font-bold">
                <Smartphone className="h-4 w-4 text-primary" /> Active Devices
              </h2>
              {devices.length === 0 ? (
                <p className="text-xs text-ink-muted">No tracked devices yet.</p>
              ) : (
                <div className="space-y-2 text-xs">
                  {devices.map((d) => (
                    <div key={d.id} className="flex items-center justify-between border-b border-slate-100 pb-2 last:border-0 dark:border-slate-800">
                      <span>{d.deviceName || d.platform} · Last seen {formatDateIST(d.lastSeenAt)}</span>
                      <button
                        type="button"
                        onClick={async () => {
                          await authed(`/auth/devices/${d.id}`, { method: 'DELETE' });
                          load();
                        }}
                        className="font-bold text-danger hover:underline"
                      >
                        Revoke
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="flex flex-wrap gap-3">
              <button type="button" onClick={logoutAll} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-4 py-2 text-xs font-bold">
                <LogOut className="h-3.5 w-3.5" /> Sign out of all devices
              </button>
              <button type="button" onClick={deleteAccount} className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 px-4 py-2 text-xs font-bold text-danger">
                <Trash2 className="h-3.5 w-3.5" /> Request Account Deletion (7-day grace)
              </button>
            </div>
          </div>
        )}

        {/* TAB 4: PASS SUBSCRIPTION MANAGEMENT (Testbook Style — Real DB Only) */}
        {tab === 'pass' && (
          <div className="space-y-6">
            {/* Case A: ACTIVE PASS */}
            {isActive && sub && (
              <div className="rounded-2xl border-2 border-emerald-300 bg-gradient-to-br from-emerald-50 to-teal-50 p-6 shadow-card dark:border-emerald-800 dark:from-emerald-950/40 dark:to-slate-900">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-success px-2.5 py-0.5 text-[10px] font-black uppercase text-white">
                      <CheckCircle2 className="h-3 w-3" /> Active
                    </span>
                    <h2 className="mt-2 text-2xl font-black text-secondary dark:text-white">{sub.planName}</h2>
                    <p className="text-xs text-ink-muted">Validity: {totalValidity} Days · Remaining: <strong>{daysLeft} Days</strong></p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-ink-muted">Amount Paid</p>
                    <p className="text-2xl font-black text-accent">{formatINR(sub.amountPaise)}</p>
                  </div>
                </div>

                <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-emerald-200 dark:bg-emerald-900">
                  <div className="h-full rounded-full bg-success transition-all" style={{ width: `${pctLeft}%` }} />
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                  <div className="rounded-lg bg-white/80 p-2.5 dark:bg-slate-800">
                    <p className="text-ink-muted">Purchased On</p>
                    <p className="font-bold">{formatDateIST(sub.purchasedAt)}</p>
                  </div>
                  <div className="rounded-lg bg-white/80 p-2.5 dark:bg-slate-800">
                    <p className="text-ink-muted">Activation Date</p>
                    <p className="font-bold">{formatDateIST(sub.startsAt)}</p>
                  </div>
                  <div className="rounded-lg bg-white/80 p-2.5 dark:bg-slate-800">
                    <p className="text-ink-muted">Expiry Date</p>
                    <p className="font-bold">{formatDateIST(sub.endsAt)}</p>
                  </div>
                  <div className="rounded-lg bg-white/80 p-2.5 dark:bg-slate-800">
                    <p className="text-ink-muted">Payment Status</p>
                    <p className="font-bold uppercase text-success">{sub.paymentStatus}</p>
                  </div>
                </div>

                <p className="mt-3 text-[11px] font-semibold text-ink-muted">
                  Renewal Rule: {pass?.renewalRuleText}
                </p>

                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" onClick={() => setShowBenefits((v) => !v)} className="rounded-lg border border-primary bg-white px-4 py-2 text-xs font-bold text-primary">
                    {showBenefits ? 'Hide Benefits' : 'View Benefits'}
                  </button>
                  <button type="button" onClick={() => setShowTxn((v) => !v)} className="inline-flex items-center gap-1 rounded-lg border bg-white px-4 py-2 text-xs font-bold">
                    <Receipt className="h-3.5 w-3.5" /> {showTxn ? 'Hide Transaction' : 'View Transaction'}
                  </button>
                  <Link href="/pass" className="rounded-lg bg-primary px-5 py-2 text-xs font-bold text-white hover:bg-primary-dark">
                    Renew Pass
                  </Link>
                </div>

                {showBenefits && (
                  <ul className="mt-4 grid grid-cols-1 gap-2 border-t border-emerald-200 pt-4 text-xs sm:grid-cols-2">
                    {(sub.benefits || []).map((b: any) => (
                      <li key={b.key} className="flex items-center gap-1.5 font-semibold">
                        <CheckCircle2 className="h-4 w-4 text-success" /> {b.label}
                      </li>
                    ))}
                  </ul>
                )}

                {showTxn && (
                  <div className="mt-4 space-y-1 border-t border-emerald-200 pt-4 text-xs">
                    <p><strong>Transaction ID:</strong> {sub.transactionId || '—'}</p>
                    <p><strong>Invoice No:</strong> {sub.invoiceNumber || '—'}</p>
                    <p><strong>Order ID:</strong> {sub.orderId || '—'}</p>
                  </div>
                )}
              </div>
            )}

            {/* Case B: EXPIRED PASS */}
            {isExpired && sub && (
              <div className="space-y-4">
                <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-danger dark:border-red-900 dark:bg-red-950/40">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
                  <div>
                    <p className="font-extrabold">Your Pass has expired. Renew now to continue enjoying premium benefits.</p>
                    <p className="text-xs">Premium access via Pass is disabled automatically until a new verified payment completes.</p>
                  </div>
                </div>
                <div className="rounded-xl border bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-base font-black">Previous Pass: {sub.planName}</h2>
                    <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-danger">Expired</span>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                    <div><p className="text-ink-muted">Purchased</p><p className="font-bold">{formatDateIST(sub.purchasedAt)}</p></div>
                    <div><p className="text-ink-muted">Expired On</p><p className="font-bold">{formatDateIST(sub.endsAt)}</p></div>
                    <div><p className="text-ink-muted">Amount Paid</p><p className="font-bold">{formatINR(sub.amountPaise)}</p></div>
                    <div><p className="text-ink-muted">Transaction ID</p><p className="font-bold">{sub.transactionId || '—'}</p></div>
                  </div>
                </div>
              </div>
            )}

            {/* Case C: NOT PURCHASED / PENDING / FAILED / CANCELLED / REFUNDED */}
            {!isActive && !isExpired && (
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center gap-2.5">
                  <Clock className="h-5 w-5 text-primary" />
                  <div>
                    <h2 className="text-lg font-black">{pass?.statusLabel === 'Not Purchased' ? 'No Active Pass' : pass?.statusLabel}</h2>
                    <p className="text-xs text-ink-muted">
                      {pass?.statusLabel === 'Pending Payment'
                        ? 'Your recent payment is awaiting gateway confirmation.'
                        : pass?.statusLabel === 'Payment Failed'
                        ? 'Your last payment attempt failed. Please try again with a plan below.'
                        : 'Select a plan below to unlock eligible test series, PYP shifts, study notes & unlimited practice.'}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Available Plans when Expired or Not Active */}
            {!isActive && (catalog?.plans || []).length > 0 && (
              <div className="space-y-3">
                <h2 className="text-lg font-extrabold">Get Access to All Exams</h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {catalog.plans.map((p: any) => (
                    <div key={p.planVersionId} className="relative rounded-xl border bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
                      {p.isRecommended && (
                        <span className="absolute -top-2 right-3 rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold text-white">RECOMMENDED</span>
                      )}
                      <p className="font-bold">{p.name}</p>
                      <p className="text-xs text-ink-muted">{p.validityDays} Days Validity</p>
                      <div className="mt-2 flex items-baseline gap-2">
                        <span className="text-xl font-black text-primary">{formatINR(p.pricePaise)}</span>
                        {p.originalPricePaise > p.pricePaise && (
                          <span className="text-xs text-slate-400 line-through">{formatINR(p.originalPricePaise)}</span>
                        )}
                      </div>
                      <Link href="/pass" className="mt-3 block w-full rounded-lg bg-primary py-2 text-center text-xs font-bold text-white hover:bg-primary-dark">
                        {isExpired ? 'Buy Pass / Renew Pass' : 'Buy Pass'}
                      </Link>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Complete Pass Purchase History (never removed after renewal) */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
              <h2 className="mb-3 text-sm font-extrabold">Pass Purchase & Transaction History</h2>
              {(pass?.history || []).length === 0 ? (
                <p className="text-xs text-ink-muted">No Pass transactions yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-800">
                      <tr>
                        <th className="px-3 py-2">Plan</th>
                        <th className="px-3 py-2">Date</th>
                        <th className="px-3 py-2">Txn / Invoice</th>
                        <th className="px-3 py-2">Amount</th>
                        <th className="px-3 py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y dark:divide-slate-800">
                      {pass.history.map((t: any) => (
                        <tr key={t.orderId}>
                          <td className="px-3 py-2 font-bold">{t.planName}</td>
                          <td className="px-3 py-2">{formatDateIST(t.createdAt)}</td>
                          <td className="px-3 py-2 font-mono text-[11px]">{t.paymentId || t.invoiceNumber || t.orderId.slice(0, 8)}</td>
                          <td className="px-3 py-2 font-bold">{formatINR(t.totalPaise)}</td>
                          <td className="px-3 py-2 uppercase">{t.status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
