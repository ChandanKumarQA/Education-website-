'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Crown, LogOut, Smartphone, Trash2, User } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { authed, clearSession, formatDateIST, formatINR, getAccessToken } from '@/services/api';

export default function AccountPage() {
  const [me, setMe] = useState<any>(null);
  const [pass, setPass] = useState<any>(null);
  const [examSel, setExamSel] = useState<any>(null);
  const [txns, setTxns] = useState<any[]>([]);
  const [devices, setDevices] = useState<any[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    if (!getAccessToken()) return;
    const [m, p, es, t, d] = await Promise.all([
      authed<any>('/me').catch(() => null),
      authed<any>('/pass/me').catch(() => null),
      authed<any>('/exam-selection/me').catch(() => null),
      authed<any[]>('/pass/transactions').catch(() => []),
      authed<any[]>('/auth/devices').catch(() => []),
    ]);
    setMe(m);
    setPass(p);
    setExamSel(es);
    setTxns(t || []);
    setDevices(d || []);
  }

  useEffect(() => {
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

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl space-y-6">
        <h1 className="text-2xl font-extrabold">Account, Devices & Pass History</h1>
        {msg && <p className="rounded-lg bg-amber-50 p-3 text-xs font-semibold text-warning">{msg}</p>}

        <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-5 shadow-card dark:border-indigo-900 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-primary">My Selected Exam</h2>
              <p className="mt-1 text-lg font-black">
                {examSel?.primaryExam
                  ? `${examSel.primaryExam.examName}${examSel.primaryExam.branchCode ? ` (${examSel.primaryExam.branchCode})` : ''}`
                  : 'No exam selected yet'}
              </p>
              {(examSel?.selectedExams || []).length > 1 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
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
                      className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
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
              <Link href="/select-exam" className="rounded-lg bg-primary px-4 py-2 text-xs font-bold text-white">
                Change Exam
              </Link>
              <Link href="/select-exam?mode=add" className="rounded-lg border border-primary bg-white px-4 py-2 text-xs font-bold text-primary">
                Add Another Exam
              </Link>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-bold">Profile</h2>
            <p className="mt-2 text-lg font-extrabold">{me.fullName}</p>
            <p className="text-xs text-ink-muted">{me.email || me.mobile} · Role: {me.role}</p>
            <p className="mt-1 text-xs text-ink-muted">City: {me.city || 'Not set'}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <h2 className="flex items-center gap-1.5 text-sm font-bold">
              <Crown className="h-4 w-4 text-accent" /> PrepArena Pass Status
            </h2>
            <p className="mt-2 text-lg font-extrabold capitalize">{pass?.state || 'never'}</p>
            {pass?.subscription && (
              <p className="text-xs text-ink-muted">
                {pass.subscription.planName} · Valid till {formatDateIST(pass.subscription.endsAt)}
              </p>
            )}
            <Link href="/pass" className="mt-3 inline-block rounded-lg bg-accent px-4 py-1.5 text-xs font-bold text-white">
              {pass?.state === 'active' ? 'Extend / Manage' : 'Get Pass'}
            </Link>
          </div>
        </div>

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

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-3 text-sm font-bold">Pass Transactions & Invoices</h2>
          {txns.length === 0 ? (
            <p className="text-xs text-ink-muted">No Pass orders yet.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {txns.map((t) => (
                <div key={t.orderId} className="flex flex-wrap justify-between gap-2 border-b border-slate-100 pb-2 last:border-0 dark:border-slate-800">
                  <span>{t.planName} · {t.invoiceNumber || t.orderId.slice(0, 8)}</span>
                  <span className="font-bold">{formatINR(t.totalPaise)} ({t.status})</span>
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
    </AppShell>
  );
}
