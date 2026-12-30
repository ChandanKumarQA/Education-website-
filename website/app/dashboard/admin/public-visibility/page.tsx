'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, Globe, RefreshCw, Search } from 'lucide-react';
import { authed, formatINR } from '@/services/api';

type Tab = 'homepage' | 'exams' | 'courses' | 'test-series' | 'lectures' | 'tests' | 'plans';

export default function AdminPublicVisibilityPage() {
  const [tab, setTab] = useState<Tab>('homepage');
  const [q, setQ] = useState('');
  const [data, setData] = useState<any>(null);
  const [settings, setSettings] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  function notify(msg: string) {
    setErr(null);
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  }

  async function load(query = q) {
    setLoading(true);
    setErr(null);
    try {
      const qs = query.trim() ? `?q=${encodeURIComponent(query.trim())}` : '';
      const res = await authed<any>(`/admin/public-visibility${qs}`);
      setData(res);
      setSettings(res.settings || {});
    } catch (e: any) {
      setErr(e?.message || 'Failed to load public visibility controls');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load('');
  }, []);

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErr(null);
    try {
      await authed('/admin/public-visibility/settings', {
        method: 'PATCH',
        body: JSON.stringify(settings),
      });
      notify('Homepage visibility settings saved!');
    } catch (e: any) {
      setErr(e?.message || 'Could not save settings');
    } finally {
      setSaving(false);
    }
  }

  async function patchItem(path: string, body: any, label: string) {
    setErr(null);
    try {
      await authed(`/admin/public-visibility/${path}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      });
      notify(label);
      await load();
    } catch (e: any) {
      setErr(e?.message || 'Update failed');
    }
  }

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl bg-secondary px-4 py-3 text-xs font-semibold text-white shadow-xl">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" /> {toast}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-2xl font-extrabold">
            <Globe className="h-6 w-6 text-primary" /> Public Visibility Control
          </h2>
          <p className="text-xs text-ink-muted">
            Control what guests see without login: homepage sections, offer banner, popular exams, featured courses, demo videos, free tests &amp; Pass plans.
          </p>
        </div>
        <button
          type="button"
          onClick={() => load()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {err && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-danger">{err}</div>}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ['homepage', 'Homepage Sections & Offer'],
            ['exams', 'Exams'],
            ['courses', 'Courses'],
            ['test-series', 'Test Series'],
            ['lectures', 'Free Demo Videos'],
            ['tests', 'Free Mock Tests'],
            ['plans', 'Pass Plans'],
          ] as Array<[Tab, string]>
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`rounded-lg px-3.5 py-2 text-xs font-bold ${
              tab === k ? 'bg-primary text-white' : 'border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab !== 'homepage' && tab !== 'plans' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            load(q);
          }}
          className="flex gap-2"
        >
          <div className="relative max-w-sm flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-ink-muted" />
            <input
              placeholder="Filter items by name or title…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="w-full rounded-lg border py-1.5 pl-8 pr-3 text-xs dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
          <button type="submit" className="rounded-lg bg-secondary px-4 py-1.5 text-xs font-bold text-white dark:bg-primary">
            Filter
          </button>
        </form>
      )}

      {tab === 'homepage' && (
        <form onSubmit={saveSettings} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-sm font-bold">Homepage Offer Strip &amp; Public Sections</h3>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <input
              placeholder="Offer Banner Text"
              value={settings.offerBannerText || ''}
              onChange={(e) => setSettings({ ...settings, offerBannerText: e.target.value })}
              className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
            <input
              placeholder="Offer Banner Link (e.g. /pass)"
              value={settings.offerBannerLink || '/pass'}
              onChange={(e) => setSettings({ ...settings, offerBannerLink: e.target.value })}
              className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {[
              ['showOfferBanner', 'Show Offer Strip'],
              ['showFreeMocks', 'Show Free Mock Tests'],
              ['showPassPlans', 'Show Pass Plans Preview'],
              ['showBooks', 'Show Books & Study Notes'],
              ['showCurrentAffairs', 'Show Current Affairs & Jobs'],
              ['showWhyChooseUs', 'Show Why Choose Us'],
              ['showSelections', 'Show Student Success Stories'],
            ].map(([key, label]) => (
              <label key={key} className="flex items-center gap-2 rounded-lg border border-slate-200 p-2.5 text-xs font-semibold dark:border-slate-700">
                <input
                  type="checkbox"
                  checked={settings[key] !== false}
                  onChange={(e) => setSettings({ ...settings, [key]: e.target.checked })}
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-primary px-5 py-2 text-xs font-bold text-white hover:bg-primary-dark disabled:opacity-50"
          >
            {saving ? 'Saving…' : 'Save Visibility Settings'}
          </button>
        </form>
      )}

      {tab === 'exams' && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800">
              <tr><th className="px-4 py-3">Exam</th><th className="px-4 py-3">Category</th><th className="px-4 py-3">Public Status</th><th className="px-4 py-3">Actions</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {(data?.exams || []).map((ex: any) => (
                <tr key={ex.id}>
                  <td className="px-4 py-3 font-bold">{ex.name}</td>
                  <td className="px-4 py-3 text-ink-muted">{ex.categoryName}</td>
                  <td className="px-4 py-3">{ex.status} {ex.isPopular ? '· Popular' : ''} {ex.isUpcoming ? '· Upcoming' : ''}</td>
                  <td className="flex flex-wrap gap-1.5 px-4 py-3">
                    <button type="button" onClick={() => patchItem(`exams/${ex.id}`, { isPopular: !ex.isPopular }, 'Exam homepage highlight updated.')} className="rounded border px-2 py-1 text-[10px] font-bold">
                      {ex.isPopular ? 'Unmark Popular' : 'Mark Popular'}
                    </button>
                    <button type="button" onClick={() => patchItem(`exams/${ex.id}`, { isUpcoming: !ex.isUpcoming }, 'Exam upcoming badge updated.')} className="rounded border px-2 py-1 text-[10px] font-bold">
                      {ex.isUpcoming ? 'Remove Upcoming' : 'Mark Upcoming'}
                    </button>
                    <button type="button" onClick={() => patchItem(`exams/${ex.id}`, { status: ex.status === 'active' ? 'inactive' : 'active' }, 'Exam visibility updated.')} className="rounded bg-primary px-2 py-1 text-[10px] font-bold text-white">
                      {ex.status === 'active' ? 'Hide' : 'Show'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'courses' && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800">
              <tr><th className="px-4 py-3">Course</th><th className="px-4 py-3">Exam</th><th className="px-4 py-3">Price</th><th className="px-4 py-3">Flags</th><th className="px-4 py-3">Actions</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {(data?.courses || []).map((c: any) => (
                <tr key={c.id}>
                  <td className="px-4 py-3 font-bold">{c.title}</td>
                  <td className="px-4 py-3 text-ink-muted">{c.examName || '—'} {c.branchCode ? `· ${c.branchCode}` : ''}</td>
                  <td className="px-4 py-3">{c.pricePaise === 0 ? 'FREE' : formatINR(c.pricePaise)}</td>
                  <td className="px-4 py-3">{c.isPublished ? 'Public' : 'Hidden'} {c.isPopular ? '· Featured' : ''}</td>
                  <td className="flex flex-wrap gap-1.5 px-4 py-3">
                    <button type="button" onClick={() => patchItem(`courses/${c.id}`, { isPopular: !c.isPopular }, 'Course featured flag updated.')} className="rounded border px-2 py-1 text-[10px] font-bold">
                      {c.isPopular ? 'Unfeature' : 'Feature'}
                    </button>
                    <button type="button" onClick={() => patchItem(`courses/${c.id}`, { isPublished: !c.isPublished }, 'Course visibility updated.')} className="rounded bg-primary px-2 py-1 text-[10px] font-bold text-white">
                      {c.isPublished ? 'Unpublish' : 'Publish'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'test-series' && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800">
              <tr><th className="px-4 py-3">Test Series</th><th className="px-4 py-3">Exam</th><th className="px-4 py-3">Flags</th><th className="px-4 py-3">Actions</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {(data?.testSeries || []).map((ts: any) => (
                <tr key={ts.id}>
                  <td className="px-4 py-3 font-bold">{ts.title}</td>
                  <td className="px-4 py-3 text-ink-muted">{ts.examName || '—'} {ts.branchCode ? `· ${ts.branchCode}` : ''}</td>
                  <td className="px-4 py-3">{ts.isPublished ? 'Public' : 'Hidden'} {ts.isFeatured ? '· Featured' : ''}</td>
                  <td className="flex flex-wrap gap-1.5 px-4 py-3">
                    <button type="button" onClick={() => patchItem(`test-series/${ts.id}`, { isFeatured: !ts.isFeatured }, 'Test series featured flag updated.')} className="rounded border px-2 py-1 text-[10px] font-bold">
                      {ts.isFeatured ? 'Unfeature' : 'Feature'}
                    </button>
                    <button type="button" onClick={() => patchItem(`test-series/${ts.id}`, { isPublished: !ts.isPublished }, 'Test series visibility updated.')} className="rounded bg-primary px-2 py-1 text-[10px] font-bold text-white">
                      {ts.isPublished ? 'Unpublish' : 'Publish'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'lectures' && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800">
              <tr><th className="px-4 py-3">Lecture</th><th className="px-4 py-3">Course</th><th className="px-4 py-3">Access</th><th className="px-4 py-3">Action</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {(data?.lectures || []).map((l: any) => (
                <tr key={l.id}>
                  <td className="px-4 py-3 font-bold">{l.title}</td>
                  <td className="px-4 py-3 text-ink-muted">{l.courseTitle}</td>
                  <td className="px-4 py-3 uppercase">{l.accessType === 'free' ? 'FREE DEMO' : 'PREMIUM'}</td>
                  <td className="px-4 py-3">
                    <button type="button" onClick={() => patchItem(`lectures/${l.id}`, { accessType: l.accessType === 'free' ? 'premium' : 'free' }, 'Lecture demo flag updated.')} className="rounded bg-primary px-2.5 py-1 text-[10px] font-bold text-white">
                      {l.accessType === 'free' ? 'Make Premium' : 'Make Free Demo'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'tests' && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800">
              <tr><th className="px-4 py-3">Test</th><th className="px-4 py-3">Series</th><th className="px-4 py-3">Access</th><th className="px-4 py-3">Action</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {(data?.tests || []).map((t: any) => (
                <tr key={t.id}>
                  <td className="px-4 py-3 font-bold">{t.title}</td>
                  <td className="px-4 py-3 text-ink-muted">{t.seriesTitle}</td>
                  <td className="px-4 py-3 uppercase">{t.accessType}</td>
                  <td className="px-4 py-3">
                    <button type="button" onClick={() => patchItem(`tests/${t.id}`, { accessType: t.accessType === 'free' ? 'paid' : 'free' }, 'Test free/paid visibility updated.')} className="rounded bg-primary px-2.5 py-1 text-[10px] font-bold text-white">
                      {t.accessType === 'free' ? 'Mark Paid' : 'Mark Free'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'plans' && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800">
              <tr><th className="px-4 py-3">Plan</th><th className="px-4 py-3">Price</th><th className="px-4 py-3">Validity</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Action</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {(data?.plans || []).map((p: any) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 font-bold">{p.name} {p.isRecommended ? '★' : ''}</td>
                  <td className="px-4 py-3">{formatINR(p.pricePaise)}</td>
                  <td className="px-4 py-3">{p.validityDays || '—'} days</td>
                  <td className="px-4 py-3 uppercase">{p.status}</td>
                  <td className="px-4 py-3">
                    <button type="button" onClick={() => patchItem(`plans/${p.id}`, { status: p.status === 'active' ? 'inactive' : 'active' }, 'Pass plan visibility updated.')} className="rounded bg-primary px-2.5 py-1 text-[10px] font-bold text-white">
                      {p.status === 'active' ? 'Hide from Pass Page' : 'Show on Pass Page'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
