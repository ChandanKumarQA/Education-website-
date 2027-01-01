'use client';

import { useEffect, useState } from 'react';
import { BarChart3, Crown, Plus, Search, Tag, Users } from 'lucide-react';
import PaginationBar from '@/components/PaginationBar';
import { authed, formatDateIST, formatINR } from '@/services/api';

type Tab = 'plans' | 'subscriptions' | 'coupons' | 'reports';

export default function AdminPassManagementPage() {
  const [tab, setTab] = useState<Tab>('plans');
  const [overview, setOverview] = useState<any>(null);
  const [plans, setPlans] = useState<any[]>([]);
  const [benefits, setBenefits] = useState<any[]>([]);
  const [subs, setSubs] = useState<any[]>([]);
  const [coupons, setCoupons] = useState<any[]>([]);
  const [reports, setReports] = useState<any>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [subsPage, setSubsPage] = useState(1);
  const [subsPageSize, setSubsPageSize] = useState(10);
  const [txnPage, setTxnPage] = useState(1);
  const [txnPageSize, setTxnPageSize] = useState(10);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [planForm, setPlanForm] = useState({
    name: '', description: '', originalPriceRupees: 999, priceRupees: 399, validityDays: 365, isRecommended: false, benefitKeys: [] as string[],
  });
  const [couponForm, setCouponForm] = useState({
    code: '', discountType: 'percent', percentOff: 10, flatOffRupees: 50, maxDiscountRupees: 100, minOrderRupees: 100, maxUses: 1000, userLimit: 1, expiresAt: '', description: '',
  });
  const [extTarget, setExtTarget] = useState<{ id: string; name: string } | null>(null);
  const [extDays, setExtDays] = useState(30);
  const [extReason, setExtReason] = useState('');
  const [grantForm, setGrantForm] = useState({ emailOrMobile: '', planVersionId: '', days: 30, reason: 'QA testing access' });
  const [grantBusy, setGrantBusy] = useState(false);

  async function loadAll() {
    try {
      const [ov, pl, bn, co, rp] = await Promise.all([
        authed<any>('/admin/pass/overview').catch(() => null),
        authed<any[]>('/admin/pass/plans').catch(() => []),
        authed<any[]>('/admin/pass/benefits').catch(() => []),
        authed<any[]>('/admin/pass/coupons').catch(() => []),
        authed<any>('/admin/pass/reports').catch(() => null),
      ]);
      setOverview(ov); setPlans(pl); setBenefits(bn); setCoupons(co); setReports(rp);
      await loadSubs();
    } catch (e: any) { setErr(e.message); }
  }

  async function loadSubs(q = search, st = statusFilter) {
    setSubsPage(1);
    const qp = new URLSearchParams();
    if (q.trim()) qp.set('search', q.trim());
    if (st) qp.set('status', st);
    const list = await authed<any[]>(`/admin/pass/subscriptions?${qp.toString()}`).catch(() => []);
    setSubs(list);
  }

  useEffect(() => { loadAll(); }, []);

  function flash(ok?: string, fail?: string) { setMsg(ok || null); setErr(fail || null); }

  async function createPlan(e: React.FormEvent) {
    e.preventDefault();
    try {
      await authed('/admin/pass/plans', {
        method: 'POST',
        body: JSON.stringify({
          name: planForm.name,
          description: planForm.description,
          originalPricePaise: Math.round(Number(planForm.originalPriceRupees) * 100),
          pricePaise: Math.round(Number(planForm.priceRupees) * 100),
          validityDays: Number(planForm.validityDays),
          isRecommended: planForm.isRecommended,
          benefitKeys: planForm.benefitKeys,
        }),
      });
      setPlanForm({ name: '', description: '', originalPriceRupees: 999, priceRupees: 399, validityDays: 365, isRecommended: false, benefitKeys: [] });
      flash('Subscription plan created!');
      loadAll();
    } catch (ex: any) { flash(undefined, ex.message); }
  }

  async function togglePlanStatus(p: any) {
    try {
      await authed(`/admin/pass/plans/${p.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: p.status === 'active' ? 'inactive' : 'active' }),
      });
      loadAll();
    } catch (ex: any) { flash(undefined, ex.message); }
  }

  async function createCoupon(e: React.FormEvent) {
    e.preventDefault();
    try {
      await authed('/admin/pass/coupons', {
        method: 'POST',
        body: JSON.stringify({
          code: couponForm.code,
          discountType: couponForm.discountType,
          percentOff: couponForm.percentOff,
          flatOffPaise: Math.round(Number(couponForm.flatOffRupees) * 100),
          maxDiscountPaise: Math.round(Number(couponForm.maxDiscountRupees) * 100),
          minOrderPaise: Math.round(Number(couponForm.minOrderRupees) * 100),
          maxUses: Number(couponForm.maxUses),
          userLimit: Number(couponForm.userLimit),
          expiresAt: couponForm.expiresAt || null,
          description: couponForm.description,
        }),
      });
      setCouponForm({ ...couponForm, code: '', description: '' });
      flash('Coupon created!');
      loadAll();
    } catch (ex: any) { flash(undefined, ex.message); }
  }

  async function extendSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!extTarget) return;
    try {
      await authed(`/admin/pass/subscriptions/${extTarget.id}/extend`, {
        method: 'POST',
        body: JSON.stringify({ days: Number(extDays), reason: extReason }),
      });
      setExtTarget(null);
      setExtReason('');
      flash(`Extended ${extTarget.name}'s pass by ${extDays} days (audit logged).`);
      loadAll();
    } catch (ex: any) { flash(undefined, ex.message); }
  }

  async function grantSubmit(e: React.FormEvent) {
    e.preventDefault();
    setGrantBusy(true);
    try {
      const pvId = grantForm.planVersionId || plans[0]?.planVersionId || '';
      const res = await authed<any>('/admin/pass/subscriptions/grant', {
        method: 'POST',
        body: JSON.stringify({
          emailOrMobile: grantForm.emailOrMobile.trim(),
          planVersionId: pvId,
          days: Number(grantForm.days || 30),
          reason: grantForm.reason.trim(),
        }),
      });
      setGrantForm({ ...grantForm, emailOrMobile: '' });
      flash(`Pass unlocked for ${res.studentName} (${res.email}) — ${res.planName} valid for ${res.days} days (audit logged, channel: admin_grant).`);
      loadAll();
    } catch (ex: any) {
      flash(undefined, ex.message);
    } finally {
      setGrantBusy(false);
    }
  }

  async function grantAllSubmit() {
    if (!grantForm.emailOrMobile.trim() || !grantForm.reason.trim()) {
      flash(undefined, 'Enter student email/mobile and audit reason.');
      return;
    }
    setGrantBusy(true);
    try {
      const pvId = grantForm.planVersionId || plans[0]?.planVersionId || undefined;
      const res = await authed<any>('/admin/access/grant-all', {
        method: 'POST',
        body: JSON.stringify({
          emailOrMobile: grantForm.emailOrMobile.trim(),
          planVersionId: pvId,
          days: Number(grantForm.days || 365),
          reason: grantForm.reason.trim(),
        }),
      });
      setGrantForm({ ...grantForm, emailOrMobile: '' });
      flash(
        `Full access unlocked for ${res.studentName} (${res.email}) for ${res.days}d — Pass: ${res.passGranted ? 'YES' : 'NO'}, Courses: ${res.coursesGranted}, Test Series: ${res.testSeriesGranted}, Live Batches added: ${res.batchesAdded} (audit logged).`,
      );
      loadAll();
    } catch (ex: any) {
      flash(undefined, ex.message);
    } finally {
      setGrantBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-black">Pass Subscription Management</h1>
        <p className="text-xs text-ink-muted">Configure plans, benefits, coupons, search active/expired passes, manually extend validity (audit logged) & track renewal revenue.</p>
      </div>

      {/* KPI Cards */}
      {overview && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            ['Active Passes', overview.activePasses, 'text-success'],
            ['Expired Passes', overview.expiredPasses, 'text-danger'],
            ['Pending Orders', overview.pendingOrders, 'text-warning'],
            ['Failed Orders', overview.failedOrders, 'text-danger'],
            ['Total Revenue', formatINR(overview.totalRevenuePaise), 'text-primary'],
            ['Renewals', `${overview.renewalCount} (${formatINR(overview.renewalRevenuePaise)})`, 'text-accent'],
          ].map(([k, v, cls]) => (
            <div key={String(k)} className="rounded-xl border bg-white p-3.5 shadow-card dark:border-slate-800 dark:bg-slate-900">
              <p className="text-[10px] font-bold uppercase text-ink-muted">{k}</p>
              <p className={`mt-1 text-base font-black ${cls}`}>{v}</p>
            </div>
          ))}
        </div>
      )}

      {msg && <div className="rounded-lg bg-green-50 p-3 text-xs font-bold text-success">{msg}</div>}
      {err && <div className="rounded-lg bg-red-50 p-3 text-xs font-bold text-danger">{err}</div>}

      <div className="flex flex-wrap gap-2">
        {[
          ['plans', 'Plans & Benefits', Crown],
          ['subscriptions', 'Purchased Passes', Users],
          ['coupons', 'Coupons', Tag],
          ['reports', 'Revenue & Renewals', BarChart3],
        ].map(([k, label, Icon]: any) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold ${
              tab === k ? 'bg-primary text-white' : 'border bg-white dark:border-slate-700 dark:bg-slate-900'
            }`}
          >
            <Icon className="h-3.5 w-3.5" /> {label}
          </button>
        ))}
      </div>

      {/* TAB 1: PLANS & BENEFITS */}
      {tab === 'plans' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <form onSubmit={createPlan} className="space-y-3 rounded-xl border bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-extrabold">Create Subscription Plan</h2>
            <input required placeholder="Plan Name (e.g. Yearly Premium Pass)" value={planForm.name} onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
            <input placeholder="Description" value={planForm.description} onChange={(e) => setPlanForm({ ...planForm, description: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
            <div className="grid grid-cols-3 gap-2">
              <input type="number" placeholder="Orig ₹" value={planForm.originalPriceRupees} onChange={(e) => setPlanForm({ ...planForm, originalPriceRupees: Number(e.target.value) })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
              <input type="number" placeholder="Price ₹" value={planForm.priceRupees} onChange={(e) => setPlanForm({ ...planForm, priceRupees: Number(e.target.value) })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
              <input type="number" placeholder="Days" value={planForm.validityDays} onChange={(e) => setPlanForm({ ...planForm, validityDays: Number(e.target.value) })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold">
              <input type="checkbox" checked={planForm.isRecommended} onChange={(e) => setPlanForm({ ...planForm, isRecommended: e.target.checked })} /> Recommended Badge
            </label>
            <div className="space-y-1">
              <p className="text-[11px] font-bold">Included Benefits:</p>
              <div className="flex flex-wrap gap-2 text-xs">
                {benefits.map((b) => (
                  <label key={b.key} className="inline-flex items-center gap-1 rounded border px-2 py-1 dark:border-slate-700">
                    <input
                      type="checkbox"
                      checked={planForm.benefitKeys.includes(b.key)}
                      onChange={(e) => setPlanForm({
                        ...planForm,
                        benefitKeys: e.target.checked ? [...planForm.benefitKeys, b.key] : planForm.benefitKeys.filter((k) => k !== b.key),
                      })}
                    />
                    {b.label}
                  </label>
                ))}
              </div>
            </div>
            <button type="submit" className="inline-flex items-center gap-1 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-white"><Plus className="h-3.5 w-3.5" /> Create Plan</button>
          </form>

          <div className="space-y-2 rounded-xl border bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-extrabold">Configured Plans ({plans.length})</h2>
            {plans.map((p) => (
              <div key={p.id} className="rounded-lg border p-3 text-xs dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <p className="font-bold">{p.name} {p.isRecommended && <span className="ml-1 rounded bg-accent px-1.5 py-0.5 text-[9px] text-white">REC</span>}</p>
                  <button type="button" onClick={() => togglePlanStatus(p)} className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${p.status === 'active' ? 'bg-green-100 text-success' : 'bg-slate-200 text-slate-600'}`}>
                    {p.status}
                  </button>
                </div>
                <p className="mt-1 text-ink-muted">{formatINR(p.pricePaise)} (was {formatINR(p.originalPricePaise)}) · {p.validityDays}d · {(p.benefitKeys || []).length} benefits</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: PURCHASED PASSES (Active / Expired + Grant Test Pass + Manual Extend) */}
      {tab === 'subscriptions' && (
        <div className="space-y-4">
          <form onSubmit={grantSubmit} className="space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/70 p-4 text-xs dark:border-indigo-900/50 dark:bg-indigo-950/20">
            <div>
              <p className="font-extrabold text-primary">Grant Complimentary / Test Pass (Admin Only · Audit Logged)</p>
              <p className="text-[11px] text-ink-muted">Kisi student account (e.g. student@preparena.in) ko QA testing ke liye Pass unlock karein — koi fake payment record create nahi hota (channel: admin_grant).</p>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
              <input
                required
                value={grantForm.emailOrMobile}
                onChange={(e) => setGrantForm({ ...grantForm, emailOrMobile: e.target.value })}
                placeholder="Student email or mobile *"
                className="rounded-lg border bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
              />
              <select
                value={grantForm.planVersionId || plans[0]?.planVersionId || ''}
                onChange={(e) => setGrantForm({ ...grantForm, planVersionId: e.target.value })}
                className="rounded-lg border bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
              >
                {plans.map((p) => (
                  <option key={p.planVersionId} value={p.planVersionId}>
                    {p.name} ({p.validityDays}d)
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                max={1095}
                value={grantForm.days}
                onChange={(e) => setGrantForm({ ...grantForm, days: Number(e.target.value) })}
                placeholder="Days (e.g. 30 / 365)"
                className="rounded-lg border bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                required
                minLength={3}
                value={grantForm.reason}
                onChange={(e) => setGrantForm({ ...grantForm, reason: e.target.value })}
                placeholder="Audit reason *"
                className="rounded-lg border bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
              />
              <button
                type="submit"
                disabled={grantBusy || plans.length === 0}
                className="rounded-lg bg-primary px-4 py-2 font-bold text-white disabled:opacity-60"
              >
                {grantBusy ? 'Granting...' : 'Unlock Pass'}
              </button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-indigo-200/70 pt-2.5 dark:border-indigo-900/50">
              <p className="text-[11px] text-ink-muted">
                QA testing ke liye 1 click me <strong>Pass + Saare Courses + Saari Test Series + Saari Live Batches</strong> unlock karein:
              </p>
              <button
                type="button"
                disabled={grantBusy}
                onClick={grantAllSubmit}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {grantBusy ? 'Unlocking...' : 'Unlock Pass + All Classes (QA)'}
              </button>
            </div>
          </form>

          <div className="flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by student name, email or mobile..." className="w-full rounded-lg border py-2 pl-9 pr-3 text-xs dark:bg-slate-800" />
            </div>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800">
              <option value="">All Statuses</option>
              <option value="active">Active</option>
              <option value="expired">Expired</option>
              <option value="cancelled">Cancelled</option>
              <option value="refunded">Refunded</option>
            </select>
            <button type="button" onClick={() => loadSubs(search, statusFilter)} className="rounded-lg bg-primary px-4 py-2 text-xs font-bold text-white">Filter</button>
          </div>

          {extTarget && (
            <form onSubmit={extendSubmit} className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs">
              <span className="font-bold">Extend {extTarget.name}:</span>
              <input type="number" min={1} max={1095} value={extDays} onChange={(e) => setExtDays(Number(e.target.value))} className="w-20 rounded border px-2 py-1" placeholder="Days" />
              <input required minLength={3} value={extReason} onChange={(e) => setExtReason(e.target.value)} className="flex-1 min-w-[200px] rounded border px-2 py-1" placeholder="Audit reason (required)..." />
              <button type="submit" className="rounded bg-accent px-3 py-1 font-bold text-white">Confirm Extend</button>
              <button type="button" onClick={() => setExtTarget(null)} className="rounded border bg-white px-2 py-1">Cancel</button>
            </form>
          )}

          <div className="overflow-x-auto rounded-xl border bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800">
                <tr>
                  <th className="px-3 py-2.5">Student</th>
                  <th className="px-3 py-2.5">Plan</th>
                  <th className="px-3 py-2.5">Expiry / Days Left</th>
                  <th className="px-3 py-2.5">Amount / Txn</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y dark:divide-slate-800">
                {subs.length === 0 ? (
                  <tr><td colSpan={6} className="px-4 py-6 text-center text-ink-muted">No subscriptions found.</td></tr>
                ) : (
                  subs.slice((subsPage - 1) * subsPageSize, subsPage * subsPageSize).map((s) => (
                    <tr key={s.id}>
                      <td className="px-3 py-2.5"><p className="font-bold">{s.studentName}</p><p className="text-[11px] text-ink-muted">{s.email || s.mobile}</p></td>
                      <td className="px-3 py-2.5 font-semibold">{s.planName}</td>
                      <td className="px-3 py-2.5">{formatDateIST(s.endsAt)} ({s.daysLeft}d)</td>
                      <td className="px-3 py-2.5">{formatINR(s.amountPaise || 0)}<p className="font-mono text-[10px] text-ink-muted">{s.transactionId || '—'}</p></td>
                      <td className="px-3 py-2.5"><span className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${s.computedStatus === 'active' ? 'bg-green-100 text-success' : 'bg-red-100 text-danger'}`}>{s.computedStatus}</span></td>
                      <td className="px-3 py-2.5"><button type="button" onClick={() => setExtTarget({ id: s.id, name: s.studentName })} className="rounded bg-primary/10 px-2.5 py-1 text-[11px] font-bold text-primary">Extend</button></td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
            <div className="border-t border-slate-100 p-3 dark:border-slate-800">
              <PaginationBar
                page={subsPage}
                pageSize={subsPageSize}
                totalItems={subs.length}
                onPageChange={setSubsPage}
                onPageSizeChange={setSubsPageSize}
                pageSizeOptions={[10, 20, 50]}
                compact
                label="subscriptions"
              />
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: COUPONS */}
      {tab === 'coupons' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <form onSubmit={createCoupon} className="space-y-3 rounded-xl border bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-extrabold">Create Coupon</h2>
            <div className="grid grid-cols-2 gap-2">
              <input required placeholder="CODE (e.g. GATE20)" value={couponForm.code} onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value.toUpperCase() })} className="rounded-lg border px-3 py-2 text-xs uppercase dark:bg-slate-800" />
              <select value={couponForm.discountType} onChange={(e) => setCouponForm({ ...couponForm, discountType: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800">
                <option value="percent">Percent (%)</option>
                <option value="fixed">Fixed (₹)</option>
              </select>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {couponForm.discountType === 'percent' ? (
                <input type="number" placeholder="% Off" value={couponForm.percentOff} onChange={(e) => setCouponForm({ ...couponForm, percentOff: Number(e.target.value) })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
              ) : (
                <input type="number" placeholder="Flat ₹" value={couponForm.flatOffRupees} onChange={(e) => setCouponForm({ ...couponForm, flatOffRupees: Number(e.target.value) })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
              )}
              <input type="number" placeholder="Max ₹" value={couponForm.maxDiscountRupees} onChange={(e) => setCouponForm({ ...couponForm, maxDiscountRupees: Number(e.target.value) })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
              <input type="number" placeholder="Min Order ₹" value={couponForm.minOrderRupees} onChange={(e) => setCouponForm({ ...couponForm, minOrderRupees: Number(e.target.value) })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
            </div>
            <input type="date" value={couponForm.expiresAt} onChange={(e) => setCouponForm({ ...couponForm, expiresAt: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
            <button type="submit" className="rounded-lg bg-primary px-4 py-2 text-xs font-bold text-white">Create Coupon</button>
          </form>

          <div className="space-y-2 rounded-xl border bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-extrabold">Coupons ({coupons.length})</h2>
            {coupons.map((c) => (
              <div key={c.id} className="flex items-center justify-between rounded border p-2.5 text-xs dark:border-slate-800">
                <div>
                  <p className="font-mono font-bold text-primary">{c.code}</p>
                  <p className="text-ink-muted">{c.discountType === 'percent' ? `${c.percentOff}% off` : formatINR(c.flatOffPaise)} · Used {c.usedCount}/{c.maxUses}</p>
                </div>
                <button type="button" onClick={async () => { await authed(`/admin/pass/coupons/${c.id}`, { method: 'PATCH', body: JSON.stringify({ status: c.status === 'active' ? 'inactive' : 'active' }) }); loadAll(); }} className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${c.status === 'active' ? 'bg-green-100 text-success' : 'bg-slate-200'}`}>
                  {c.status}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: REVENUE & RENEWALS */}
      {tab === 'reports' && (
        <div className="space-y-5">
          <div className="overflow-x-auto rounded-xl border bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800">
                <tr><th className="px-4 py-2.5">Plan</th><th className="px-4 py-2.5">Paid</th><th className="px-4 py-2.5">Failed</th><th className="px-4 py-2.5">Refunded</th><th className="px-4 py-2.5">Revenue</th></tr>
              </thead>
              <tbody className="divide-y dark:divide-slate-800">
                {(reports?.byPlan || []).map((r: any, i: number) => (
                  <tr key={i}><td className="px-4 py-2.5 font-bold">{r.planName}</td><td className="px-4 py-2.5">{r.paidCount}</td><td className="px-4 py-2.5">{r.failedCount}</td><td className="px-4 py-2.5">{r.refundedCount}</td><td className="px-4 py-2.5 font-black text-accent">{formatINR(r.revenuePaise)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="overflow-x-auto rounded-xl border bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800">
                <tr><th className="px-3 py-2">Date</th><th className="px-3 py-2">Student</th><th className="px-3 py-2">Plan</th><th className="px-3 py-2">Amount</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Payment ID</th></tr>
              </thead>
              <tbody className="divide-y dark:divide-slate-800">
                {(reports?.transactions || []).slice((txnPage - 1) * txnPageSize, txnPage * txnPageSize).map((t: any) => (
                  <tr key={t.orderId}><td className="px-3 py-2">{formatDateIST(t.createdAt)}</td><td className="px-3 py-2 font-semibold">{t.studentName}</td><td className="px-3 py-2">{t.planName}</td><td className="px-3 py-2 font-bold">{formatINR(t.totalPaise)}</td><td className="px-3 py-2 uppercase">{t.status}</td><td className="px-3 py-2 font-mono text-[10px]">{t.paymentId || '—'}</td></tr>
                ))}
              </tbody>
            </table>
            <div className="border-t border-slate-100 p-3 dark:border-slate-800">
              <PaginationBar
                page={txnPage}
                pageSize={txnPageSize}
                totalItems={(reports?.transactions || []).length}
                onPageChange={setTxnPage}
                onPageSizeChange={setTxnPageSize}
                pageSizeOptions={[10, 20, 50]}
                compact
                label="transactions"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
