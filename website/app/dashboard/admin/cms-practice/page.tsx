'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, Plus, RefreshCw, Target, Trash2, Upload } from 'lucide-react';
import CsvGuideBox, { QUESTION_BANK_SAMPLE_CSV } from '@/components/admin/CsvGuideBox';
import { authed } from '@/services/api';

export default function AdminPracticeCmsPage() {
  const [tab, setTab] = useState<'sets' | 'questions' | 'csv'>('sets');
  const [meta, setMeta] = useState<any>({ exams: [], branches: [], subjects: [], topics: [] });
  const [sets, setSets] = useState<any[]>([]);
  const [questions, setQuestions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [setForm, setSetForm] = useState({
    title: '', examId: '', branchId: '', subjectId: '', chapterId: '', setType: 'chapter',
    pyqYear: '', pyqShift: '', difficulty: '2', durationMin: '20', marksPerQuestion: '2', negativeMarks: '0.5',
    accessType: 'free', status: 'published', isDemo: false, description: '',
  });

  const [qForm, setQForm] = useState({
    code: '', type: 'single_mcq', examId: '', subjectId: '', chapterId: '', practiceSetId: '',
    stemEn: '', stemHi: '', optionA: '', optionB: '', optionC: '', optionD: '', correct: 'A',
    explanation: '', formulaText: '', imageUrl: '', explanationImageUrl: '', videoSolutionUrl: '',
    difficulty: '2', marks: '2', negativeMarks: '0.5', isPyq: false, pyqYear: '', pyqShift: '', isDemo: false,
  });

  const [csvForm, setCsvForm] = useState({ examId: '', subjectId: '', practiceSetId: '', csvText: '' });

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }

  async function load() {
    setLoading(true);
    setErr(null);
    try {
      const [m, s, q] = await Promise.all([
        authed<any>('/admin/practice/meta'),
        authed<any[]>('/admin/practice/sets'),
        authed<any[]>('/admin/practice/questions'),
      ]);
      setMeta(m);
      setSets(Array.isArray(s) ? s : []);
      setQuestions(Array.isArray(q) ? q : []);
    } catch (e: any) {
      setErr(e.message || 'Failed to load Practice CMS');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function createSet(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    try {
      await authed('/admin/practice/sets', { method: 'POST', body: JSON.stringify(setForm) });
      notify('Practice set created.');
      setSetForm({ ...setForm, title: '', description: '' });
      load();
    } catch (e: any) {
      setErr(e.message);
    }
  }

  async function toggleSetStatus(s: any) {
    const next = s.status === 'published' ? 'unpublished' : 'published';
    await authed(`/admin/practice/sets/${s.id}`, { method: 'PATCH', body: JSON.stringify({ status: next }) });
    notify(`Practice set marked ${next}.`);
    load();
  }

  async function deleteSet(id: string) {
    await authed(`/admin/practice/sets/${id}`, { method: 'DELETE' });
    notify('Practice set deleted.');
    load();
  }

  async function createQuestion(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    try {
      await authed('/admin/practice/questions', { method: 'POST', body: JSON.stringify(qForm) });
      notify('Question added & published.');
      setQForm({ ...qForm, code: '', stemEn: '', stemHi: '', optionA: '', optionB: '', optionC: '', optionD: '', explanation: '', formulaText: '' });
      load();
    } catch (e: any) {
      setErr(e.message);
    }
  }

  async function importCsv(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    try {
      const r = await authed<any>('/admin/practice/questions/import-csv', { method: 'POST', body: JSON.stringify(csvForm) });
      notify(`Imported ${r.imported} questions (${r.failed} failed).`);
      setCsvForm({ ...csvForm, csvText: '' });
      load();
    } catch (e: any) {
      setErr(e.message);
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
          <Link href="/dashboard/admin/upload-center" className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Upload Center
          </Link>
          <h2 className="mt-1 flex items-center gap-2 text-2xl font-extrabold">
            <Target className="h-6 w-6 text-primary" /> Practice Questions CMS
          </h2>
          <p className="text-xs text-ink-muted">Manage Practice Sets, MCQ/MSQ/NAT Questions, PYQs, Images, Formulas &amp; CSV Bulk Imports.</p>
        </div>
        <button type="button" onClick={load} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900">
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {err && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-danger">{err}</div>}

      <div className="flex gap-2">
        {[
          { id: 'sets', label: `Practice Sets (${sets.length})` },
          { id: 'questions', label: `Question Bank (${questions.length})` },
          { id: 'csv', label: 'Bulk CSV Import' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as any)}
            className={`rounded-xl px-4 py-2 text-xs font-bold ${tab === t.id ? 'bg-primary text-white' : 'border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'sets' && (
        <div className="space-y-5">
          <form onSubmit={createSet} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <h3 className="flex items-center gap-1.5 text-sm font-extrabold"><Plus className="h-4 w-4 text-primary" /> Create Practice Set</h3>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <input required placeholder="Practice Set Title *" value={setForm.title} onChange={(e) => setSetForm({ ...setForm, title: e.target.value })} className="rounded-lg border px-3 py-2 text-xs md:col-span-2 dark:bg-slate-800" />
              <select required value={setForm.examId} onChange={(e) => setSetForm({ ...setForm, examId: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800">
                <option value="">Select Exam *</option>
                {(meta.exams || []).map((ex: any) => <option key={ex.id} value={ex.id}>{ex.name}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
              <select value={setForm.subjectId} onChange={(e) => setSetForm({ ...setForm, subjectId: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800">
                <option value="">Subject (optional)</option>
                {(meta.subjects || []).map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <select value={setForm.branchId} onChange={(e) => setSetForm({ ...setForm, branchId: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800">
                <option value="">Branch (optional)</option>
                {(meta.branches || []).map((b: any) => <option key={b.id} value={b.id}>{b.name} ({b.code})</option>)}
              </select>
              <select value={setForm.setType} onChange={(e) => setSetForm({ ...setForm, setType: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800">
                <option value="chapter">Chapter Practice</option>
                <option value="subject">Subject Practice</option>
                <option value="practice">General Drill</option>
                <option value="pyq">PYQ Set</option>
                <option value="pyq_demo">Sample PYQ-Style (Demo)</option>
              </select>
              <select value={setForm.accessType} onChange={(e) => setSetForm({ ...setForm, accessType: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800">
                <option value="free">Free</option>
                <option value="premium">Premium (Pass)</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <input type="number" placeholder="Duration (mins)" value={setForm.durationMin} onChange={(e) => setSetForm({ ...setForm, durationMin: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
              <input type="number" step="0.25" placeholder="Marks / Q" value={setForm.marksPerQuestion} onChange={(e) => setSetForm({ ...setForm, marksPerQuestion: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
              <input type="number" step="0.25" placeholder="Negative Marks" value={setForm.negativeMarks} onChange={(e) => setSetForm({ ...setForm, negativeMarks: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
              <button type="submit" className="rounded-lg bg-primary px-4 py-2 text-xs font-bold text-white">Create Set</button>
            </div>
          </form>

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800">
                <tr>
                  <th className="px-3 py-2.5 font-bold">Title</th>
                  <th className="px-3 py-2.5 font-bold">Exam</th>
                  <th className="px-3 py-2.5 font-bold">Subject</th>
                  <th className="px-3 py-2.5 font-bold">Qs</th>
                  <th className="px-3 py-2.5 font-bold">Access</th>
                  <th className="px-3 py-2.5 font-bold">Status</th>
                  <th className="px-3 py-2.5 text-right font-bold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {sets.slice(0, 100).map((s) => (
                  <tr key={s.id}>
                    <td className="max-w-[260px] truncate px-3 py-2.5 font-semibold">{s.title}</td>
                    <td className="px-3 py-2.5">{s.examName}</td>
                    <td className="px-3 py-2.5">{s.subjectName || '—'}</td>
                    <td className="px-3 py-2.5 font-bold">{s.questionsCount}</td>
                    <td className="px-3 py-2.5 uppercase">{s.accessType}</td>
                    <td className="px-3 py-2.5"><span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">{s.status}</span></td>
                    <td className="flex justify-end gap-1.5 px-3 py-2.5">
                      <button type="button" onClick={() => toggleSetStatus(s)} className="rounded border px-2 py-1 text-[10px] font-bold">
                        {s.status === 'published' ? 'Unpublish' : 'Publish'}
                      </button>
                      <button type="button" onClick={() => deleteSet(s.id)} className="rounded bg-red-50 p-1 text-danger"><Trash2 className="h-3.5 w-3.5" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'questions' && (
        <form onSubmit={createQuestion} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-sm font-extrabold">Add Single Question (MCQ / MSQ / NAT)</h3>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
            <select value={qForm.type} onChange={(e) => setQForm({ ...qForm, type: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800">
              <option value="single_mcq">Single MCQ</option>
              <option value="msq">Multiple Select (MSQ)</option>
              <option value="nat">Numerical (NAT)</option>
            </select>
            <select value={qForm.examId} onChange={(e) => setQForm({ ...qForm, examId: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800">
              <option value="">Assign Exam</option>
              {(meta.exams || []).map((ex: any) => <option key={ex.id} value={ex.id}>{ex.name}</option>)}
            </select>
            <select value={qForm.subjectId} onChange={(e) => setQForm({ ...qForm, subjectId: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800">
              <option value="">Subject</option>
              {(meta.subjects || []).map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <select value={qForm.practiceSetId} onChange={(e) => setQForm({ ...qForm, practiceSetId: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800">
              <option value="">Add to Practice Set (optional)</option>
              {sets.map((s: any) => <option key={s.id} value={s.id}>{s.title}</option>)}
            </select>
          </div>
          <textarea required rows={2} placeholder="Question stem (English) *" value={qForm.stemEn} onChange={(e) => setQForm({ ...qForm, stemEn: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
          <textarea rows={2} placeholder="Question stem (Hindi - optional)" value={qForm.stemHi} onChange={(e) => setQForm({ ...qForm, stemHi: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
          {qForm.type !== 'nat' && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input placeholder="Option A" value={qForm.optionA} onChange={(e) => setQForm({ ...qForm, optionA: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
              <input placeholder="Option B" value={qForm.optionB} onChange={(e) => setQForm({ ...qForm, optionB: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
              <input placeholder="Option C" value={qForm.optionC} onChange={(e) => setQForm({ ...qForm, optionC: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
              <input placeholder="Option D" value={qForm.optionD} onChange={(e) => setQForm({ ...qForm, optionD: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
            </div>
          )}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <input required placeholder={qForm.type === 'msq' ? 'Correct (e.g. A,C)' : qForm.type === 'nat' ? 'Numeric value (e.g. 42.5)' : 'Correct (A/B/C/D)'} value={qForm.correct} onChange={(e) => setQForm({ ...qForm, correct: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
            <input placeholder="Formula used (optional)" value={qForm.formulaText} onChange={(e) => setQForm({ ...qForm, formulaText: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
            <input placeholder="Video solution URL (optional)" value={qForm.videoSolutionUrl} onChange={(e) => setQForm({ ...qForm, videoSolutionUrl: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
          </div>
          <textarea rows={2} placeholder="Detailed step-by-step explanation" value={qForm.explanation} onChange={(e) => setQForm({ ...qForm, explanation: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-xs font-semibold">
              <input type="checkbox" checked={qForm.isPyq} onChange={(e) => setQForm({ ...qForm, isPyq: e.target.checked })} /> Authentic PYQ?
            </label>
            <button type="submit" className="rounded-lg bg-primary px-5 py-2 text-xs font-bold text-white">Save Question</button>
          </div>
        </form>
      )}

      {tab === 'csv' && (
        <form onSubmit={importCsv} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <h3 className="flex items-center gap-1.5 text-sm font-extrabold"><Upload className="h-4 w-4 text-primary" /> Bulk Import Questions (CSV)</h3>
          <CsvGuideBox
            variant="bank"
            onLoadExample={(csv) => {
              setCsvForm((prev) => ({ ...prev, csvText: csv }));
              setErr(null);
            }}
          />
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
            <Upload className="h-3.5 w-3.5" /> Choose .csv File
            <input
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => {
                  setCsvForm((prev) => ({ ...prev, csvText: String(reader.result || '') }));
                  notify(`Loaded ${file.name}`);
                };
                reader.readAsText(file, 'utf-8');
                e.currentTarget.value = '';
              }}
            />
          </label>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <select value={csvForm.examId} onChange={(e) => setCsvForm({ ...csvForm, examId: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800">
              <option value="">Assign Exam</option>
              {(meta.exams || []).map((ex: any) => <option key={ex.id} value={ex.id}>{ex.name}</option>)}
            </select>
            <select value={csvForm.subjectId} onChange={(e) => setCsvForm({ ...csvForm, subjectId: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800">
              <option value="">Assign Subject</option>
              {(meta.subjects || []).map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <select value={csvForm.practiceSetId} onChange={(e) => setCsvForm({ ...csvForm, practiceSetId: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800">
              <option value="">Assign Practice Set (optional)</option>
              {sets.map((s: any) => <option key={s.id} value={s.id}>{s.title}</option>)}
            </select>
          </div>
          <textarea
            required
            rows={6}
            value={csvForm.csvText}
            onChange={(e) => setCsvForm({ ...csvForm, csvText: e.target.value })}
            placeholder={QUESTION_BANK_SAMPLE_CSV}
            className="w-full rounded-lg border bg-slate-50 p-3 font-mono text-[11px] dark:bg-slate-800"
          />
          <button type="submit" className="rounded-lg bg-primary px-5 py-2 text-xs font-bold text-white">Validate &amp; Import Questions</button>
        </form>
      )}
    </div>
  );
}
