'use client';

import { useEffect, useState } from 'react';
import { FolderTree, Link2, Plus, Trash2 } from 'lucide-react';
import { authed } from '@/services/api';

type Tab = 'categories' | 'exams' | 'mappings';

export default function AdminExamManagementPage() {
  const [tab, setTab] = useState<Tab>('categories');
  const [categories, setCategories] = useState<any[]>([]);
  const [exams, setExams] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [mappings, setMappings] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [series, setSeries] = useState<any[]>([]);
  const [notes, setNotes] = useState<any[]>([]);
  const [books, setBooks] = useState<any[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [catForm, setCatForm] = useState({ name: '', description: '', bannerUrl: '', sortOrder: 0 });
  const [exForm, setExForm] = useState({
    categoryId: '', name: '', shortName: '', description: '', logoUrl: '', bannerUrl: '',
    requiresBranch: false, isPopular: false, sortOrder: 0, branchIds: [] as string[],
  });
  const [mapForm, setMapForm] = useState({ contentType: 'course', contentId: '', examId: '', branchId: '' });

  async function loadAll() {
    try {
      const [c, e, b, m, co, ts, sn, bk] = await Promise.all([
        authed<any[]>('/admin/exam-selection/categories').catch(() => []),
        authed<any[]>('/admin/exam-selection/exams').catch(() => []),
        authed<any[]>('/admin/engineering/branches').catch(() => []),
        authed<any[]>('/admin/exam-selection/mappings').catch(() => []),
        authed<any[]>('/admin/cms/courses').catch(() => []),
        authed<any[]>('/admin/cms/test-series').catch(() => []),
        authed<any[]>('/admin/v2/notes').catch(() => []),
        authed<any[]>('/admin/v2/books').catch(() => []),
      ]);
      setCategories(c); setExams(e); setBranches(b); setMappings(m);
      setCourses(co); setSeries(ts); setNotes(sn); setBooks(bk);
    } catch (ex: any) {
      setErr(ex.message);
    }
  }

  useEffect(() => { loadAll(); }, []);

  function flash(ok?: string, fail?: string) { setMsg(ok || null); setErr(fail || null); }

  async function createCategory(e: React.FormEvent) {
    e.preventDefault();
    try {
      await authed('/admin/exam-selection/categories', { method: 'POST', body: JSON.stringify(catForm) });
      setCatForm({ name: '', description: '', bannerUrl: '', sortOrder: 0 });
      flash('Exam category created!');
      loadAll();
    } catch (ex: any) { flash(undefined, ex.message); }
  }

  async function createExam(e: React.FormEvent) {
    e.preventDefault();
    try {
      await authed('/admin/exam-selection/exams', { method: 'POST', body: JSON.stringify(exForm) });
      setExForm({ categoryId: '', name: '', shortName: '', description: '', logoUrl: '', bannerUrl: '', requiresBranch: false, isPopular: false, sortOrder: 0, branchIds: [] });
      flash('Exam created & mapped!');
      loadAll();
    } catch (ex: any) { flash(undefined, ex.message); }
  }

  async function toggleExamStatus(ex: any) {
    try {
      await authed(`/admin/exam-selection/exams/${ex.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: ex.status === 'active' ? 'inactive' : 'active' }),
      });
      loadAll();
    } catch (e: any) { flash(undefined, e.message); }
  }

  async function addMapping(e: React.FormEvent) {
    e.preventDefault();
    try {
      await authed('/admin/exam-selection/mappings', {
        method: 'POST',
        body: JSON.stringify({ ...mapForm, branchId: mapForm.branchId || null }),
      });
      flash('Content mapped to exam/branch!');
      loadAll();
    } catch (ex: any) { flash(undefined, ex.message); }
  }

  const contentOptions =
    mapForm.contentType === 'course' ? courses :
    mapForm.contentType === 'test_series' ? series :
    mapForm.contentType === 'study_note' ? notes :
    books;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-black">Exam Management & Multi-Exam Content Mapping</h1>
        <p className="text-xs text-ink-muted">
          Add/edit exam categories, exams (logo, banner, branch rules, active/inactive, order) and map any course, test series, note or book to multiple exams.
        </p>
      </div>

      {msg && <div className="rounded-lg bg-green-50 p-3 text-xs font-bold text-success">{msg}</div>}
      {err && <div className="rounded-lg bg-red-50 p-3 text-xs font-bold text-danger">{err}</div>}

      <div className="flex flex-wrap gap-2">
        {[
          ['categories', 'Exam Categories', FolderTree],
          ['exams', 'Exams & Branch Rules', FolderTree],
          ['mappings', 'Multi-Exam Content Mapping', Link2],
        ].map(([k, label, Icon]: any) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold ${
              tab === k ? 'bg-primary text-white' : 'border bg-white text-ink dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
            }`}
          >
            <Icon className="h-3.5 w-3.5" /> {label}
          </button>
        ))}
      </div>

      {tab === 'categories' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <form onSubmit={createCategory} className="space-y-3 rounded-xl border bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-extrabold">Add Exam Category</h2>
            <input required placeholder="Category Name (e.g. Defence Technical)" value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
            <input placeholder="Description" value={catForm.description} onChange={(e) => setCatForm({ ...catForm, description: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
            <div className="grid grid-cols-2 gap-2">
              <input placeholder="Banner URL (optional)" value={catForm.bannerUrl} onChange={(e) => setCatForm({ ...catForm, bannerUrl: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
              <input type="number" placeholder="Order" value={catForm.sortOrder} onChange={(e) => setCatForm({ ...catForm, sortOrder: Number(e.target.value) })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
            </div>
            <button type="submit" className="inline-flex items-center gap-1 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-white"><Plus className="h-3.5 w-3.5" /> Create Category</button>
          </form>
          <div className="space-y-2 rounded-xl border bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-extrabold">Categories ({categories.length})</h2>
            {categories.map((c) => (
              <div key={c.id} className="flex items-center justify-between rounded border p-2.5 text-xs dark:border-slate-800">
                <div><strong>{c.name}</strong> <span className="text-ink-muted">(order {c.sortOrder})</span></div>
                <button type="button" onClick={async () => { await authed(`/admin/exam-selection/categories/${c.id}`, { method: 'DELETE' }); loadAll(); }} className="text-danger"><Trash2 className="h-4 w-4" /></button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'exams' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <form onSubmit={createExam} className="space-y-3 rounded-xl border bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-extrabold">Add New Exam</h2>
            <select required value={exForm.categoryId} onChange={(e) => setExForm({ ...exForm, categoryId: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-xs dark:bg-slate-800">
              <option value="">Select Category</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input required placeholder="Exam Name (e.g. ISRO Scientist SC)" value={exForm.name} onChange={(e) => setExForm({ ...exForm, name: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
              <input placeholder="Short Name" value={exForm.shortName} onChange={(e) => setExForm({ ...exForm, shortName: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
            </div>
            <input placeholder="Description" value={exForm.description} onChange={(e) => setExForm({ ...exForm, description: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
            <div className="grid grid-cols-2 gap-2">
              <input placeholder="Logo URL (optional)" value={exForm.logoUrl} onChange={(e) => setExForm({ ...exForm, logoUrl: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
              <input placeholder="Banner URL (optional)" value={exForm.bannerUrl} onChange={(e) => setExForm({ ...exForm, bannerUrl: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
            </div>
            <div className="flex flex-wrap gap-4 text-xs">
              <label className="flex items-center gap-1.5 font-semibold">
                <input type="checkbox" checked={exForm.requiresBranch} onChange={(e) => setExForm({ ...exForm, requiresBranch: e.target.checked })} /> Requires Branch Dropdown
              </label>
              <label className="flex items-center gap-1.5 font-semibold">
                <input type="checkbox" checked={exForm.isPopular} onChange={(e) => setExForm({ ...exForm, isPopular: e.target.checked })} /> Mark as Popular
              </label>
            </div>
            {exForm.requiresBranch && (
              <div className="flex flex-wrap gap-2 text-xs">
                {branches.map((b) => (
                  <label key={b.id} className="inline-flex items-center gap-1 rounded border px-2 py-1 dark:border-slate-700">
                    <input
                      type="checkbox"
                      checked={exForm.branchIds.includes(b.id)}
                      onChange={(e) => setExForm({
                        ...exForm,
                        branchIds: e.target.checked ? [...exForm.branchIds, b.id] : exForm.branchIds.filter((id) => id !== b.id),
                      })}
                    />
                    {b.code}
                  </label>
                ))}
              </div>
            )}
            <button type="submit" className="rounded-lg bg-primary px-4 py-2 text-xs font-bold text-white">Create Exam</button>
          </form>

          <div className="max-h-[540px] space-y-2 overflow-y-auto rounded-xl border bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-extrabold">All Exams ({exams.length})</h2>
            {exams.map((ex) => (
              <div key={ex.id} className="flex items-center justify-between gap-2 rounded border p-2.5 text-xs dark:border-slate-800">
                <div>
                  <p className="font-bold">{ex.name} <span className="text-ink-muted">({ex.categoryName})</span></p>
                  <p className="text-[11px] text-ink-muted">
                    {ex.requiresBranch ? `Branches: ${(ex.branchCodes || []).join(', ') || 'None'}` : 'No branch required'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => toggleExamStatus(ex)} className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${ex.status === 'active' ? 'bg-green-100 text-success' : 'bg-slate-200 text-slate-600'}`}>
                    {ex.status}
                  </button>
                  <button type="button" onClick={async () => { await authed(`/admin/exam-selection/exams/${ex.id}`, { method: 'DELETE' }); loadAll(); }} className="text-danger"><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'mappings' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <form onSubmit={addMapping} className="space-y-3 rounded-xl border bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-extrabold">Map Content to Exam & Branch</h2>
            <p className="text-[11px] text-ink-muted">Example: Map one Digital Electronics course to GATE EC, GATE EE, SSC JE EE & RRB JE EE.</p>
            <select value={mapForm.contentType} onChange={(e) => setMapForm({ ...mapForm, contentType: e.target.value, contentId: '' })} className="w-full rounded-lg border px-3 py-2 text-xs dark:bg-slate-800">
              <option value="course">Course</option>
              <option value="test_series">Test Series</option>
              <option value="study_note">Study Note / PDF</option>
              <option value="book">Book / E-book</option>
            </select>
            <select required value={mapForm.contentId} onChange={(e) => setMapForm({ ...mapForm, contentId: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-xs dark:bg-slate-800">
              <option value="">Select Content</option>
              {contentOptions.map((item: any) => <option key={item.id} value={item.id}>{item.title}</option>)}
            </select>
            <select required value={mapForm.examId} onChange={(e) => setMapForm({ ...mapForm, examId: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-xs dark:bg-slate-800">
              <option value="">Target Exam</option>
              {exams.map((ex) => <option key={ex.id} value={ex.id}>{ex.name}</option>)}
            </select>
            <select value={mapForm.branchId} onChange={(e) => setMapForm({ ...mapForm, branchId: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-xs dark:bg-slate-800">
              <option value="">All Branches / Not Applicable</option>
              {branches.map((b) => <option key={b.id} value={b.id}>{b.code} — {b.name}</option>)}
            </select>
            <button type="submit" className="rounded-lg bg-accent px-4 py-2 text-xs font-bold text-white">Add Mapping</button>
          </form>

          <div className="max-h-[540px] space-y-1.5 overflow-y-auto rounded-xl border bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-2 text-sm font-extrabold">Active Content Mappings ({mappings.length})</h2>
            {mappings.map((m) => (
              <div key={m.id} className="flex items-center justify-between gap-2 rounded border p-2 text-xs dark:border-slate-800">
                <span>
                  <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-primary">{m.contentType}</span>{' '}
                  <strong>{m.contentTitle || m.contentId}</strong> → {m.examName}{m.branchCode ? ` (${m.branchCode})` : ''}
                </span>
                <button type="button" onClick={async () => { await authed(`/admin/exam-selection/mappings/${m.id}`, { method: 'DELETE' }); loadAll(); }} className="text-danger"><Trash2 className="h-3.5 w-3.5" /></button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
