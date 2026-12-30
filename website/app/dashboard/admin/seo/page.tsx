'use client';

import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Globe,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { authed } from '@/services/api';

type Tab = 'meta' | 'analytics' | 'redirects';

const EMPTY_FORM = {
  path: '/exams/gate/ec',
  entityType: 'branch',
  title: '',
  description: '',
  focusKeyword: '',
  canonicalUrl: '',
  ogImage: '',
  isIndexable: true,
  customSlug: '',
  h1Override: '',
  seoContent: '',
};

export default function AdminSeoPage() {
  const [tab, setTab] = useState<Tab>('meta');
  const [data, setData] = useState<any>(null);
  const [form, setForm] = useState<any>(EMPTY_FORM);
  const [analytics, setAnalytics] = useState<any>({
    googleSiteVerification: '',
    gaMeasurementId: '',
    gtmContainerId: '',
    defaultOgImage: '/app-icon.png',
    siteUrl: 'https://preparena-web.vercel.app',
  });
  const [redirForm, setRedirForm] = useState({ fromPath: '', toPath: '', statusCode: 301 });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  function notify(msg: string) {
    setErr(null);
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  }

  async function load() {
    setLoading(true);
    setErr(null);
    try {
      const res = await authed<any>('/admin/seo');
      setData(res);
      if (res.analytics) setAnalytics(res.analytics);
    } catch (e: any) {
      setErr(e?.message || 'Failed to load SEO settings');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function saveMeta(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErr(null);
    try {
      await authed('/admin/seo', { method: 'PUT', body: JSON.stringify(form) });
      notify(`SEO metadata saved for ${form.path}`);
      await load();
    } catch (e: any) {
      setErr(e?.message || 'Could not save SEO entry');
    } finally {
      setSaving(false);
    }
  }

  async function removeMeta(path: string) {
    setErr(null);
    try {
      await authed(`/admin/seo?path=${encodeURIComponent(path)}`, { method: 'DELETE' });
      notify(`Removed SEO override for ${path}`);
      await load();
    } catch (e: any) {
      setErr(e?.message || 'Delete failed');
    }
  }

  async function saveAnalytics(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErr(null);
    try {
      const saved = await authed<any>('/admin/seo/analytics', {
        method: 'PATCH',
        body: JSON.stringify(analytics),
      });
      setAnalytics(saved);
      notify('Search Console & Analytics IDs saved!');
    } catch (e: any) {
      setErr(e?.message || 'Could not save analytics settings');
    } finally {
      setSaving(false);
    }
  }

  async function saveRedirect(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    try {
      await authed('/admin/seo/redirects', {
        method: 'POST',
        body: JSON.stringify(redirForm),
      });
      setRedirForm({ fromPath: '', toPath: '', statusCode: 301 });
      notify('Redirect saved!');
      await load();
    } catch (e: any) {
      setErr(e?.message || 'Could not save redirect');
    }
  }

  async function deleteRedirect(id: string) {
    setErr(null);
    try {
      await authed(`/admin/seo/redirects/${id}`, { method: 'DELETE' });
      notify('Redirect removed.');
      await load();
    } catch (e: any) {
      setErr(e?.message || 'Could not delete redirect');
    }
  }

  const baseUrl = (analytics.siteUrl || 'https://preparena-web.vercel.app').replace(/\/+$/, '');
  const warnings: any[] = data?.warnings || [];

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
            <Globe className="h-6 w-6 text-primary" /> SEO &amp; Search Console Manager
          </h2>
          <p className="text-xs text-ink-muted">
            Manage unique titles, descriptions, canonical URLs, OG images, index/noindex, GA4/GTM, Search Console &amp; 301 redirects.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {err && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-danger">{err}</div>}

      <div className="flex flex-wrap gap-2">
        {([
          ['meta', `Page & Entity SEO (${data?.entries?.length || 0})`],
          ['analytics', 'Search Console & GA4 / GTM'],
          ['redirects', `301 Redirects (${data?.redirects?.length || 0})`],
        ] as Array<[Tab, string]>).map(([k, label]) => (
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

      {tab === 'meta' && (
        <div className="space-y-5">
          {/* Validation Warnings */}
          {warnings.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs dark:border-amber-900/50 dark:bg-amber-950/30">
              <p className="flex items-center gap-1.5 font-bold text-amber-800 dark:text-amber-300">
                <AlertTriangle className="h-4 w-4" /> SEO Validation Warnings ({warnings.length})
              </p>
              <ul className="mt-2 max-h-32 space-y-1 overflow-y-auto text-amber-900 dark:text-amber-200">
                {warnings.map((w, i) => (
                  <li key={i}>
                    <strong>{w.path}</strong>: {w.message}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Edit / Create Form */}
          <form onSubmit={saveMeta} className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900 md:grid-cols-2">
            <div className="flex flex-wrap items-center justify-between gap-2 md:col-span-2">
              <h3 className="text-sm font-bold">Add / Edit SEO Metadata</h3>
              <select
                defaultValue=""
                onChange={(e) => {
                  const val = e.target.value;
                  if (!val) return;
                  const [entityType, path] = val.split('|');
                  setForm({ ...EMPTY_FORM, entityType, path });
                  e.target.value = '';
                }}
                className="rounded-lg border px-2.5 py-1 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="">Quick pick Exam / Course / Test Series…</option>
                {(data?.catalog?.exams || []).map((ex: any) => (
                  <option key={`e-${ex.id}`} value={`exam|/exams/${ex.slug}`}>Exam: {ex.name}</option>
                ))}
                {(data?.catalog?.courses || []).map((c: any) => (
                  <option key={`c-${c.id}`} value={`course|/courses/${c.id}`}>Course: {c.title}</option>
                ))}
                {(data?.catalog?.testSeries || []).map((ts: any) => (
                  <option key={`ts-${ts.id}`} value={`test_series|/test-series/${ts.id}`}>Series: {ts.title}</option>
                ))}
              </select>
            </div>

            <input required placeholder="Page Path (e.g. /exams/gate/ec)" value={form.path} onChange={(e) => setForm({ ...form, path: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            <select value={form.entityType} onChange={(e) => setForm({ ...form, entityType: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
              <option value="page">Static / Hub Page</option>
              <option value="exam">Exam Page</option>
              <option value="branch">Engineering Branch Page</option>
              <option value="course">Course Page</option>
              <option value="test_series">Test Series Page</option>
              <option value="blog">Blog / Current Affairs</option>
            </select>

            <input required placeholder="SEO Title (50–65 chars recommended)" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="rounded-lg border px-3 py-2 text-xs md:col-span-2 dark:border-slate-700 dark:bg-slate-800" />
            <textarea rows={2} placeholder="Meta Description (120–160 chars recommended)" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="rounded-lg border px-3 py-2 text-xs md:col-span-2 dark:border-slate-700 dark:bg-slate-800" />
            <input placeholder="Focus Keyword" value={form.focusKeyword} onChange={(e) => setForm({ ...form, focusKeyword: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            <input placeholder="H1 Override (optional)" value={form.h1Override} onChange={(e) => setForm({ ...form, h1Override: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            <input placeholder="Canonical URL (optional)" value={form.canonicalUrl} onChange={(e) => setForm({ ...form, canonicalUrl: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            <input placeholder="OG Image HTTPS URL (optional)" value={form.ogImage} onChange={(e) => setForm({ ...form, ogImage: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            <input placeholder="Custom Slug (optional)" value={form.customSlug} onChange={(e) => setForm({ ...form, customSlug: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            <label className="flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold dark:border-slate-700">
              <input type="checkbox" checked={form.isIndexable !== false} onChange={(e) => setForm({ ...form, isIndexable: e.target.checked })} />
              Allow Search Indexing (index, follow)
            </label>
            <textarea rows={2} placeholder="SEO Overview Content (rendered in SSR HTML)" value={form.seoContent} onChange={(e) => setForm({ ...form, seoContent: e.target.value })} className="rounded-lg border px-3 py-2 text-xs md:col-span-2 dark:border-slate-700 dark:bg-slate-800" />

            <button type="submit" disabled={saving} className="rounded-lg bg-primary px-5 py-2 text-xs font-bold text-white hover:bg-primary-dark disabled:opacity-50 md:col-span-2 md:w-fit">
              {saving ? 'Saving…' : 'Save SEO Metadata'}
            </button>
          </form>

          {/* Saved Entries */}
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800">
                <tr>
                  <th className="px-4 py-3">Path</th>
                  <th className="px-4 py-3">Title</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Index</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {(data?.entries || []).length === 0 ? (
                  <tr><td colSpan={5} className="px-4 py-6 text-center text-ink-muted">No custom SEO overrides saved yet (dynamic DB metadata is active automatically).</td></tr>
                ) : (
                  (data?.entries || []).map((r: any) => (
                    <tr key={r.path}>
                      <td className="px-4 py-3 font-mono font-bold">{r.path}</td>
                      <td className="max-w-[260px] truncate px-4 py-3">{r.title}</td>
                      <td className="px-4 py-3 uppercase text-ink-muted">{r.entityType}</td>
                      <td className="px-4 py-3">{r.isIndexable === false ? 'NOINDEX' : 'INDEX'}</td>
                      <td className="flex gap-1.5 px-4 py-3">
                        <button type="button" onClick={() => setForm({ ...EMPTY_FORM, ...r, description: r.description || '', focusKeyword: r.focusKeyword || '', canonicalUrl: r.canonicalUrl || '', ogImage: r.ogImage || '', customSlug: r.customSlug || '', h1Override: r.h1Override || '', seoContent: r.seoContent || '' })} className="rounded border px-2 py-1 text-[10px] font-bold">Edit</button>
                        <button type="button" onClick={() => removeMeta(r.path)} className="rounded border border-red-200 px-2 py-1 text-danger"><Trash2 className="h-3 w-3" /></button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'analytics' && (
        <div className="space-y-5">
          <form onSubmit={saveAnalytics} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-sm font-bold">Google Search Console, GA4 &amp; GTM</h3>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <input placeholder="Production Site URL (e.g. https://preparena-web.vercel.app)" value={analytics.siteUrl || ''} onChange={(e) => setAnalytics({ ...analytics, siteUrl: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
              <input placeholder="Google Search Console Verification Code" value={analytics.googleSiteVerification || ''} onChange={(e) => setAnalytics({ ...analytics, googleSiteVerification: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
              <input placeholder="GA4 Measurement ID (e.g. G-XXXXXXXXXX)" value={analytics.gaMeasurementId || ''} onChange={(e) => setAnalytics({ ...analytics, gaMeasurementId: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
              <input placeholder="GTM Container ID (e.g. GTM-XXXXXXX)" value={analytics.gtmContainerId || ''} onChange={(e) => setAnalytics({ ...analytics, gtmContainerId: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
              <input placeholder="Default OG Image URL (/app-icon.png or https://...)" value={analytics.defaultOgImage || ''} onChange={(e) => setAnalytics({ ...analytics, defaultOgImage: e.target.value })} className="rounded-lg border px-3 py-2 text-xs md:col-span-2 dark:border-slate-700 dark:bg-slate-800" />
            </div>
            <button type="submit" disabled={saving} className="rounded-lg bg-primary px-5 py-2 text-xs font-bold text-white hover:bg-primary-dark disabled:opacity-50">
              {saving ? 'Saving…' : 'Save Analytics Settings'}
            </button>
          </form>

          <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-sm font-bold">XML Sitemaps &amp; robots.txt (Submit to Google Search Console)</h3>
            <ul className="space-y-1.5 text-xs">
              {['/sitemap.xml', '/sitemap-pages.xml', '/sitemap-exams.xml', '/sitemap-courses.xml', '/sitemap-test-series.xml', '/robots.txt'].map((p) => (
                <li key={p} className="flex items-center justify-between rounded bg-slate-50 px-3 py-2 dark:bg-slate-800">
                  <span className="font-mono">{baseUrl}{p}</span>
                  <a href={`${baseUrl}${p}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-bold text-primary hover:underline">
                    Open <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {tab === 'redirects' && (
        <div className="space-y-4">
          <form onSubmit={saveRedirect} className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900 md:grid-cols-4">
            <input required placeholder="From Path (e.g. /old-gate)" value={redirForm.fromPath} onChange={(e) => setRedirForm({ ...redirForm, fromPath: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            <input required placeholder="To Path (e.g. /exams/gate)" value={redirForm.toPath} onChange={(e) => setRedirForm({ ...redirForm, toPath: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            <select value={redirForm.statusCode} onChange={(e) => setRedirForm({ ...redirForm, statusCode: Number(e.target.value) })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
              <option value={301}>301 Permanent</option>
              <option value={302}>302 Temporary</option>
            </select>
            <button type="submit" className="rounded-lg bg-primary px-4 py-2 text-xs font-bold text-white">+ Save Redirect</button>
          </form>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800">
                <tr><th className="px-4 py-3">Redirect Rule</th><th className="px-4 py-3">Code</th><th className="px-4 py-3">Action</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {(data?.redirects || []).length === 0 ? (
                  <tr><td colSpan={3} className="px-4 py-6 text-center text-ink-muted">No custom redirects saved (built-in 301 branch &amp; /practice-questions redirects are active in next.config.mjs).</td></tr>
                ) : (
                  (data?.redirects || []).map((r: any) => (
                    <tr key={r.id}>
                      <td className="px-4 py-3 font-mono">
                        {r.fromPath} <ArrowRight className="mx-1 inline h-3 w-3" /> {r.toPath}
                      </td>
                      <td className="px-4 py-3 font-bold">{r.statusCode}</td>
                      <td className="px-4 py-3">
                        <button type="button" onClick={() => deleteRedirect(r.id)} className="rounded border border-red-200 px-2 py-1 text-danger"><Trash2 className="h-3 w-3" /></button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
