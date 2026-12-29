'use client';

import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Eye,
  FileSpreadsheet,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import ConfirmationDialog from '@/components/admin/ConfirmationDialog';
import Modal from '@/components/admin/Modal';
import { api, authed, formatDateIST, formatINR } from '@/services/api';

export default function AdminTestSeriesCmsPage() {
  const [seriesList, setSeriesList] = useState<any[]>([]);
  const [exams, setExams] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [bankQs, setBankQs] = useState<any[]>([]);
  const [selectedSeries, setSelectedSeries] = useState<any>(null);
  const [tests, setTests] = useState<any[]>([]);
  const [selectedTest, setSelectedTest] = useState<any>(null);
  const [previewData, setPreviewData] = useState<any>(null);
  const [attemptsData, setAttemptsData] = useState<any[] | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ type: 'series' | 'test'; id: string; title: string } | null>(null);

  // Forms
  const [seriesForm, setSeriesForm] = useState({
    title: '',
    description: '',
    examId: '',
    subjectId: '',
    accessType: 'FREE',
    originalPriceRupees: '0',
    discountPriceRupees: '0',
    thumbnailUrl: '',
    status: 'draft',
    scheduledPublishAt: '',
  });
  const [testForm, setTestForm] = useState({
    title: '',
    durationMin: '60',
    marksPerQuestion: '2',
    negativeMarks: '0.5',
    accessType: 'free',
    status: 'draft',
    scheduledPublishAt: '',
    instructions: '',
  });
  const [qForm, setQForm] = useState({
    body: '',
    optA: '',
    optB: '',
    optC: '',
    optD: '',
    correctIdx: 0,
    explanation: '',
  });
  const [csvText, setCsvText] = useState('');
  const [selectedBankIds, setSelectedBankIds] = useState<string[]>([]);

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }

  async function loadAll() {
    setErr(null);
    try {
      const [ts, ex, sub, qb] = await Promise.all([
        authed<any[]>('/admin/cms/test-series'),
        api<any[]>('/exams').catch(() => []),
        api<any[]>('/subjects').catch(() => []),
        authed<any[]>('/admin/v2/questions').catch(() => []),
      ]);
      setSeriesList(ts);
      setExams(ex);
      setSubjects(sub);
      setBankQs(qb);
    } catch (e: any) {
      setErr(e.message);
    }
  }

  async function loadTests(seriesId: string) {
    const list = await authed<any[]>(`/admin/cms/test-series/${seriesId}/tests`).catch(() => []);
    setTests(list);
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function createSeries(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    try {
      await authed('/admin/cms/test-series', {
        method: 'POST',
        body: JSON.stringify({
          title: seriesForm.title,
          description: seriesForm.description,
          examId: seriesForm.examId || undefined,
          subjectId: seriesForm.subjectId || undefined,
          accessType: seriesForm.accessType,
          originalPricePaise: Math.round(Number(seriesForm.originalPriceRupees || 0) * 100),
          discountPricePaise: Math.round(Number(seriesForm.discountPriceRupees || 0) * 100),
          thumbnailUrl: seriesForm.thumbnailUrl || undefined,
          status: seriesForm.status,
          scheduledPublishAt: seriesForm.scheduledPublishAt || undefined,
        }),
      });
      setSeriesForm({ ...seriesForm, title: '', description: '', thumbnailUrl: '', scheduledPublishAt: '' });
      notify('Test Series created!');
      loadAll();
    } catch (e: any) {
      setErr(e.message);
    }
  }

  async function updateSeriesStatus(id: string, status: string) {
    await authed(`/admin/cms/test-series/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
    notify(`Series status updated to ${status}`);
    loadAll();
  }

  async function duplicateSeries(id: string) {
    await authed(`/admin/cms/test-series/${id}/duplicate`, { method: 'POST' });
    notify('Test Series duplicated (including tests & questions) as draft.');
    loadAll();
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    if (deleteTarget.type === 'series') {
      await authed(`/admin/cms/test-series/${deleteTarget.id}`, { method: 'DELETE' });
      if (selectedSeries?.id === deleteTarget.id) setSelectedSeries(null);
      notify('Test Series deleted.');
      loadAll();
    } else {
      await authed(`/admin/cms/tests/${deleteTarget.id}`, { method: 'DELETE' });
      if (selectedTest?.id === deleteTarget.id) setSelectedTest(null);
      if (selectedSeries) loadTests(selectedSeries.id);
      notify('Test deleted.');
    }
    setDeleteTarget(null);
  }

  async function createTest(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedSeries) return;
    await authed(`/admin/cms/test-series/${selectedSeries.id}/tests`, {
      method: 'POST',
      body: JSON.stringify({
        ...testForm,
        durationMin: Number(testForm.durationMin),
        marksPerQuestion: Number(testForm.marksPerQuestion),
        negativeMarks: Number(testForm.negativeMarks),
        scheduledPublishAt: testForm.scheduledPublishAt || undefined,
      }),
    });
    setTestForm({ ...testForm, title: '', instructions: '' });
    notify('Test added to series!');
    loadTests(selectedSeries.id);
    loadAll();
  }

  async function updateTestStatus(id: string, status: string) {
    await authed(`/admin/cms/tests/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
    notify(`Test marked ${status}`);
    if (selectedSeries) loadTests(selectedSeries.id);
  }

  async function addManualQuestion(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedTest) return;
    await authed(`/admin/cms/tests/${selectedTest.id}/questions`, {
      method: 'POST',
      body: JSON.stringify({
        body: qForm.body,
        explanation: qForm.explanation,
        options: [qForm.optA, qForm.optB, qForm.optC, qForm.optD]
          .filter(Boolean)
          .map((body, idx) => ({ body, isCorrect: idx === qForm.correctIdx })),
      }),
    });
    setQForm({ body: '', optA: '', optB: '', optC: '', optD: '', correctIdx: 0, explanation: '' });
    notify('Question added to test!');
    if (selectedSeries) loadTests(selectedSeries.id);
  }

  async function attachFromBank() {
    if (!selectedTest || selectedBankIds.length === 0) return;
    const r = await authed<any>(`/admin/cms/tests/${selectedTest.id}/questions/from-bank`, {
      method: 'POST',
      body: JSON.stringify({ questionBankIds: selectedBankIds }),
    });
    notify(`Attached ${r.added} question(s) from Question Bank!`);
    setSelectedBankIds([]);
    if (selectedSeries) loadTests(selectedSeries.id);
  }

  async function importCsv() {
    if (!selectedTest || !csvText.trim()) return;
    const r = await authed<any>(`/admin/cms/tests/${selectedTest.id}/questions/import-csv`, {
      method: 'POST',
      body: JSON.stringify({ csvText }),
    });
    notify(`Imported ${r.importedRows}/${r.totalRows} questions (${r.errors?.length || 0} errors).`);
    setCsvText('');
    if (selectedSeries) loadTests(selectedSeries.id);
  }

  async function openPreview(testId: string) {
    const res = await authed<any>(`/admin/cms/tests/${testId}/preview`);
    setPreviewData(res);
  }

  async function openAttempts(testId: string) {
    const rows = await authed<any[]>(`/admin/cms/tests/${testId}/attempts`);
    setAttemptsData(rows);
  }

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl bg-secondary px-4 py-3 text-xs font-semibold text-white shadow-xl">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" /> {toast}
        </div>
      )}

      <div>
        <h2 className="flex items-center gap-2 text-2xl font-extrabold">
          <FileSpreadsheet className="h-6 w-6 text-primary" /> Test Series CMS Builder
        </h2>
        <p className="text-xs text-ink-muted">
          Hierarchy: Exam → Test Series → Test → Sections → Questions. Draft, Schedule, Publish, Duplicate, Preview & Performance.
        </p>
      </div>

      {err && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-danger">{err}</div>}

      {/* Create Test Series */}
      <form onSubmit={createSeries} className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900 md:grid-cols-3">
        <h3 className="md:col-span-3 text-sm font-bold">Create New Test Series</h3>
        <input required placeholder="Test Series Title" value={seriesForm.title} onChange={(e) => setSeriesForm({ ...seriesForm, title: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
        <select value={seriesForm.examId} onChange={(e) => setSeriesForm({ ...seriesForm, examId: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
          <option value="">Assign Exam (optional)</option>
          {exams.map((ex) => <option key={ex.id} value={ex.id}>{ex.name}</option>)}
        </select>
        <select value={seriesForm.subjectId} onChange={(e) => setSeriesForm({ ...seriesForm, subjectId: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
          <option value="">Assign Subject (optional)</option>
          {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <input placeholder="Description" value={seriesForm.description} onChange={(e) => setSeriesForm({ ...seriesForm, description: e.target.value })} className="rounded-lg border px-3 py-2 text-xs md:col-span-2 dark:border-slate-700 dark:bg-slate-800" />
        <input placeholder="Thumbnail HTTPS URL (optional)" value={seriesForm.thumbnailUrl} onChange={(e) => setSeriesForm({ ...seriesForm, thumbnailUrl: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
        <select value={seriesForm.accessType} onChange={(e) => setSeriesForm({ ...seriesForm, accessType: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
          <option value="FREE">FREE</option>
          <option value="PAID">PAID / PASS</option>
        </select>
        <input type="number" placeholder="Price (₹)" value={seriesForm.discountPriceRupees} onChange={(e) => setSeriesForm({ ...seriesForm, discountPriceRupees: e.target.value, originalPriceRupees: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
        <select value={seriesForm.status} onChange={(e) => setSeriesForm({ ...seriesForm, status: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
          <option value="draft">Save as Draft</option>
          <option value="published">Publish Now</option>
          <option value="scheduled">Schedule Publish</option>
        </select>
        {seriesForm.status === 'scheduled' && (
          <input type="datetime-local" value={seriesForm.scheduledPublishAt} onChange={(e) => setSeriesForm({ ...seriesForm, scheduledPublishAt: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
        )}
        <button type="submit" className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-white hover:bg-primary-dark">
          <Plus className="h-4 w-4" /> Create Test Series
        </button>
      </form>

      {/* Series List */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 dark:bg-slate-800">
            <tr>
              <th className="px-4 py-3">Title</th>
              <th className="px-4 py-3">Exam / Subject</th>
              <th className="px-4 py-3">Access</th>
              <th className="px-4 py-3">Tests / Attempts</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {seriesList.map((s) => (
              <tr key={s.id} className={selectedSeries?.id === s.id ? 'bg-primary-light/40 dark:bg-primary/10' : ''}>
                <td className="px-4 py-3 font-bold">{s.title}</td>
                <td className="px-4 py-3 text-ink-muted">{s.examName || '—'} / {s.subjectName || 'All'}</td>
                <td className="px-4 py-3">{s.accessType} {s.discountPricePaise > 0 ? `(${formatINR(s.discountPricePaise)})` : ''}</td>
                <td className="px-4 py-3">{s.testsCount} tests · {s.attemptsCount} attempts</td>
                <td className="px-4 py-3">
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${s.isPublished ? 'bg-emerald-100 text-success' : 'bg-amber-100 text-warning'}`}>
                    {s.status || (s.isPublished ? 'published' : 'draft')}
                  </span>
                </td>
                <td className="flex flex-wrap gap-1.5 px-4 py-3">
                  <button type="button" onClick={() => { setSelectedSeries(s); setSelectedTest(null); loadTests(s.id); }} className="rounded bg-primary px-2 py-1 text-[10px] font-bold text-white">Manage Tests</button>
                  <button type="button" onClick={() => updateSeriesStatus(s.id, s.isPublished ? 'unpublished' : 'published')} className="rounded border px-2 py-1 text-[10px] font-bold">{s.isPublished ? 'Unpublish' : 'Publish'}</button>
                  <button type="button" onClick={() => duplicateSeries(s.id)} className="inline-flex items-center gap-0.5 rounded border px-2 py-1 text-[10px] font-bold"><Copy className="h-3 w-3" /> Dup</button>
                  <button type="button" onClick={() => setDeleteTarget({ type: 'series', id: s.id, title: s.title })} className="rounded border border-red-200 px-2 py-1 text-[10px] font-bold text-danger"><Trash2 className="h-3 w-3" /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Selected Series -> Tests */}
      {selectedSeries && (
        <div className="space-y-4 rounded-xl border-2 border-primary/30 bg-white p-5 shadow-card dark:bg-slate-900">
          <h3 className="text-lg font-extrabold">Tests in: {selectedSeries.title}</h3>
          <form onSubmit={createTest} className="grid grid-cols-1 gap-2 md:grid-cols-4">
            <input required placeholder="Test Title" value={testForm.title} onChange={(e) => setTestForm({ ...testForm, title: e.target.value })} className="rounded-lg border px-3 py-2 text-xs md:col-span-2 dark:border-slate-700 dark:bg-slate-800" />
            <input type="number" placeholder="Duration (min)" value={testForm.durationMin} onChange={(e) => setTestForm({ ...testForm, durationMin: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            <select value={testForm.accessType} onChange={(e) => setTestForm({ ...testForm, accessType: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
              <option value="free">Free</option>
              <option value="paid">Premium / Pass</option>
            </select>
            <input type="number" step="0.25" placeholder="Marks/Q" value={testForm.marksPerQuestion} onChange={(e) => setTestForm({ ...testForm, marksPerQuestion: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            <input type="number" step="0.25" placeholder="Negative Marks" value={testForm.negativeMarks} onChange={(e) => setTestForm({ ...testForm, negativeMarks: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            <select value={testForm.status} onChange={(e) => setTestForm({ ...testForm, status: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
              <option value="draft">Draft</option>
              <option value="published">Published</option>
              <option value="scheduled">Scheduled</option>
            </select>
            <button type="submit" className="rounded-lg bg-accent px-4 py-2 text-xs font-bold text-white">+ Add Test</button>
          </form>

          <div className="space-y-2">
            {tests.map((t) => (
              <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3 text-xs dark:border-slate-700">
                <div>
                  <p className="font-bold">{t.title}</p>
                  <p className="text-ink-muted">{t.durationMin}m · {t.questionCount} Qs · +{t.marksPerQuestion}/−{t.negativeMarks} · {t.attemptsCount} attempts · Avg {t.avgScore ?? '—'}</p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" onClick={() => setSelectedTest(t)} className="rounded bg-primary px-2 py-1 font-bold text-white">Edit Questions</button>
                  <button type="button" onClick={() => openPreview(t.id)} className="inline-flex items-center gap-0.5 rounded border px-2 py-1 font-bold"><Eye className="h-3 w-3" /> Preview</button>
                  <button type="button" onClick={() => openAttempts(t.id)} className="rounded border px-2 py-1 font-bold">Attempts</button>
                  <button type="button" onClick={() => updateTestStatus(t.id, t.isPublished ? 'unpublished' : 'published')} className="rounded border px-2 py-1 font-bold">{t.isPublished ? 'Unpublish' : 'Publish'}</button>
                  <button type="button" onClick={() => setDeleteTarget({ type: 'test', id: t.id, title: t.title })} className="rounded border border-red-200 px-2 py-1 text-danger"><Trash2 className="h-3 w-3" /></button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Question Authoring for Selected Test */}
      {selectedTest && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <form onSubmit={addManualQuestion} className="space-y-2 rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <h4 className="text-sm font-bold">Add Question Manually → {selectedTest.title}</h4>
            <textarea required rows={2} placeholder="Question text" value={qForm.body} onChange={(e) => setQForm({ ...qForm, body: e.target.value })} className="w-full rounded-lg border p-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            <div className="grid grid-cols-2 gap-2">
              {(['optA', 'optB', 'optC', 'optD'] as const).map((k, idx) => (
                <input key={k} required={idx < 2} placeholder={`Option ${String.fromCharCode(65 + idx)}`} value={qForm[k]} onChange={(e) => setQForm({ ...qForm, [k]: e.target.value })} className="rounded-lg border px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800" />
              ))}
            </div>
            <select value={qForm.correctIdx} onChange={(e) => setQForm({ ...qForm, correctIdx: Number(e.target.value) })} className="rounded-lg border px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800">
              <option value={0}>Correct: Option A</option>
              <option value={1}>Correct: Option B</option>
              <option value={2}>Correct: Option C</option>
              <option value={3}>Correct: Option D</option>
            </select>
            <input placeholder="Explanation" value={qForm.explanation} onChange={(e) => setQForm({ ...qForm, explanation: e.target.value })} className="w-full rounded-lg border px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800" />
            <button type="submit" className="rounded-lg bg-primary px-4 py-2 text-xs font-bold text-white">Add Question</button>
          </form>

          <div className="space-y-4">
            <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
              <h4 className="flex items-center gap-1.5 text-sm font-bold"><Upload className="h-4 w-4 text-primary" /> Bulk Import CSV into Test</h4>
              <textarea rows={2} value={csvText} onChange={(e) => setCsvText(e.target.value)} placeholder="code,type,stem_en,stem_hi,option_a,option_b,option_c,option_d,correct,explanation,difficulty,marks,negative_marks" className="w-full rounded-lg border p-2 font-mono text-[10px] dark:border-slate-700 dark:bg-slate-800" />
              <button type="button" onClick={importCsv} className="rounded-lg bg-accent px-4 py-1.5 text-xs font-bold text-white">Import CSV</button>
            </div>

            <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
              <h4 className="text-sm font-bold">Select from Existing Question Bank</h4>
              <div className="max-h-40 space-y-1 overflow-y-auto text-xs">
                {bankQs.slice(0, 30).map((q) => (
                  <label key={q.id} className="flex items-start gap-2 rounded p-1 hover:bg-slate-50 dark:hover:bg-slate-800">
                    <input
                      type="checkbox"
                      checked={selectedBankIds.includes(q.id)}
                      onChange={(e) =>
                        setSelectedBankIds((prev) =>
                          e.target.checked ? [...prev, q.id] : prev.filter((x) => x !== q.id),
                        )
                      }
                    />
                    <span><strong>{q.code}</strong>: {q.content?.en?.stem || 'Question'}</span>
                  </label>
                ))}
              </div>
              <button type="button" disabled={selectedBankIds.length === 0} onClick={attachFromBank} className="rounded-lg bg-secondary px-4 py-1.5 text-xs font-bold text-white disabled:opacity-40 dark:bg-primary">
                Attach Selected ({selectedBankIds.length})
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Preview Modal */}
      <Modal open={Boolean(previewData)} title={`Preview: ${previewData?.test?.title || ''}`} onClose={() => setPreviewData(null)}>
        <div className="max-h-[65vh] space-y-3 overflow-y-auto text-xs">
          {previewData?.questions?.map((q: any, idx: number) => (
            <div key={q.id} className="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
              <p className="font-bold">Q{idx + 1}. {q.body}</p>
              <ul className="mt-1 space-y-0.5 pl-3">
                {q.options?.map((o: any) => (
                  <li key={o.id} className={o.isCorrect ? 'font-bold text-success' : ''}>
                    {o.isCorrect ? '✓ ' : '• '} {o.body}
                  </li>
                ))}
              </ul>
              {q.explanation && <p className="mt-1 text-ink-muted">Explanation: {q.explanation}</p>}
            </div>
          ))}
        </div>
      </Modal>

      {/* Attempts Modal */}
      <Modal open={Boolean(attemptsData)} title="Student Attempts & Performance" onClose={() => setAttemptsData(null)}>
        <div className="max-h-[60vh] overflow-y-auto text-xs">
          {attemptsData?.length === 0 ? (
            <p>No attempts recorded yet.</p>
          ) : (
            <table className="w-full text-left">
              <thead><tr><th className="py-2">Student</th><th>Status</th><th>Score</th><th>Accuracy</th><th>Date</th></tr></thead>
              <tbody>
                {attemptsData?.map((a) => (
                  <tr key={a.id} className="border-t border-slate-100">
                    <td className="py-2 font-semibold">{a.studentName}</td>
                    <td>{a.status}</td>
                    <td className="font-bold">{a.score ?? '—'}</td>
                    <td>{a.accuracy != null ? `${a.accuracy}%` : '—'}</td>
                    <td>{formatDateIST(a.submittedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Modal>

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        title={`Delete ${deleteTarget?.type}`}
        message={`Soft-delete "${deleteTarget?.title}"? Students will no longer be able to access it.`}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
