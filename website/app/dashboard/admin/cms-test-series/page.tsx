'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Eye,
  FileSpreadsheet,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import BatchPricingFields from '@/components/admin/BatchPricingFields';
import ConfirmationDialog from '@/components/admin/ConfirmationDialog';
import CsvGuideBox from '@/components/admin/CsvGuideBox';
import InlineEditCard from '@/components/admin/InlineEditCard';
import Modal from '@/components/admin/Modal';
import PaginationBar from '@/components/PaginationBar';
import { api, authed, computeDiscountPercent, formatDateIST, formatINR, resolveMediaUrl } from '@/services/api';

type ExamOption = {
  id: string;
  name: string;
  shortName?: string | null;
  categoryName?: string | null;
  requiresBranch?: boolean;
  branches?: Array<{ id: string; code: string; name: string }>;
};

export default function AdminTestSeriesCmsPage() {
  const [seriesList, setSeriesList] = useState<any[]>([]);
  const [exams, setExams] = useState<ExamOption[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [bankQs, setBankQs] = useState<any[]>([]);

  const [selectedSeries, setSelectedSeries] = useState<any>(null);
  const [editMapExamId, setEditMapExamId] = useState('');
  const [editMapBranchId, setEditMapBranchId] = useState('');
  const [savingMap, setSavingMap] = useState(false);

  const [tests, setTests] = useState<any[]>([]);
  const [loadingTests, setLoadingTests] = useState(false);
  const [selectedTest, setSelectedTest] = useState<any>(null);

  const [previewData, setPreviewData] = useState<any>(null);
  const [attemptsData, setAttemptsData] = useState<any[] | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ type: 'series' | 'test'; id: string; title: string } | null>(null);

  // Table Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [filterExamId, setFilterExamId] = useState('');
  const [hideDemo, setHideDemo] = useState(false);
  const [seriesPage, setSeriesPage] = useState(1);
  const [seriesPageSize, setSeriesPageSize] = useState(10);

  // Forms
  const [seriesForm, setSeriesForm] = useState({
    title: '',
    description: '',
    examId: '',
    branchId: '',
    subjectId: '',
    accessType: 'FREE',
    defaultTotalMarks: '100',
    defaultNegativeMarks: '0.25',
    originalPriceRupees: '',
    discountPriceRupees: '0',
    validityLabel: 'Till Exam',
    validityDays: '365',
    thumbnailUrl: '',
    status: 'draft',
    scheduledPublishAt: '',
  });
  const [editSeriesId, setEditSeriesId] = useState<string | null>(null);
  const [editSeriesForm, setEditSeriesForm] = useState({
    title: '',
    description: '',
    accessType: 'FREE',
    defaultTotalMarks: '100',
    defaultNegativeMarks: '0.25',
    originalPriceRupees: '',
    discountPriceRupees: '0',
    validityLabel: '',
    validityDays: '365',
    thumbnailUrl: '',
  });
  const [testForm, setTestForm] = useState({
    title: '',
    durationMin: '60',
    totalMarks: '100',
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

  // Bulk CSV / Excel Upload
  const [csvText, setCsvText] = useState('');
  const [excelBase64, setExcelBase64] = useState('');
  const [uploadFileName, setUploadFileName] = useState('');
  const [importing, setImporting] = useState(false);
  const [importErrors, setImportErrors] = useState<Array<{ row: number; reason: string }>>([]);
  const [selectedBankIds, setSelectedBankIds] = useState<string[]>([]);

  const testsPanelRef = useRef<HTMLDivElement>(null);
  const questionPanelRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function notify(msg: string) {
    setErr(null);
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  }

  function showErr(e: any, fallback = 'Action failed') {
    setErr(e?.message || fallback);
  }

  async function loadAll(): Promise<any[]> {
    setErr(null);
    try {
      const [ts, exSel, sub, qb] = await Promise.all([
        authed<any[]>('/admin/cms/test-series'),
        api<ExamOption[]>('/exam-selection/exams').catch(() => api<ExamOption[]>('/exams').catch(() => [])),
        api<any[]>('/subjects').catch(() => []),
        authed<any[]>('/admin/v2/questions').catch(() => []),
      ]);
      setSeriesList(ts);
      setExams(exSel);
      setSubjects(sub);
      setBankQs(qb);
      setSelectedSeries((prev: any) => {
        if (!prev) return null;
        return ts.find((r) => r.id === prev.id) || null;
      });
      return ts;
    } catch (e: any) {
      showErr(e, 'Failed to load test series');
      return [];
    }
  }

  async function loadTests(seriesId: string) {
    setLoadingTests(true);
    setErr(null);
    try {
      const list = await authed<any[]>(`/admin/cms/test-series/${seriesId}/tests`);
      setTests(list);
      setSelectedTest((prev: any) => (prev ? list.find((t) => t.id === prev.id) || null : null));
    } catch (e: any) {
      setTests([]);
      showErr(e, 'Failed to load tests for this series');
    } finally {
      setLoadingTests(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  const groupedExams = useMemo(() => {
    const groups = new Map<string, ExamOption[]>();
    for (const ex of exams) {
      const key = ex.categoryName || 'Other Exams';
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(ex);
    }
    return Array.from(groups.entries());
  }, [exams]);

  const selectedCreateExam = useMemo(
    () => exams.find((e) => e.id === seriesForm.examId) || null,
    [exams, seriesForm.examId],
  );
  const createBranches = selectedCreateExam?.branches || [];

  const selectedEditExam = useMemo(
    () => exams.find((e) => e.id === editMapExamId) || null,
    [exams, editMapExamId],
  );
  const editBranches = selectedEditExam?.branches || [];

  const demoCount = useMemo(
    () => seriesList.filter((s) => String(s.title || '').startsWith('[DEMO]')).length,
    [seriesList],
  );

  const filteredSeries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return seriesList.filter((s) => {
      if (hideDemo && String(s.title || '').startsWith('[DEMO]')) return false;
      if (filterExamId && s.examId !== filterExamId) return false;
      if (!q) return true;
      return (
        String(s.title || '').toLowerCase().includes(q) ||
        String(s.examName || '').toLowerCase().includes(q) ||
        String(s.branchCode || '').toLowerCase().includes(q) ||
        String(s.categoryName || '').toLowerCase().includes(q)
      );
    });
  }, [seriesList, searchQuery, filterExamId, hideDemo]);

  useEffect(() => {
    setSeriesPage(1);
  }, [searchQuery, filterExamId, hideDemo, seriesPageSize]);

  const paginatedSeries = useMemo(
    () => filteredSeries.slice((seriesPage - 1) * seriesPageSize, seriesPage * seriesPageSize),
    [filteredSeries, seriesPage, seriesPageSize],
  );

  function openManageTests(s: any) {
    setSelectedSeries(s);
    setEditMapExamId(s.examId || '');
    setEditMapBranchId(s.branchId || '');
    setSelectedTest(null);
    setImportErrors([]);
    loadTests(s.id);
    setTimeout(() => {
      testsPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  }

  function openEditQuestions(t: any) {
    setSelectedTest(t);
    setImportErrors([]);
    setCsvText('');
    setExcelBase64('');
    setUploadFileName('');
    setTimeout(() => {
      questionPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  }

  async function saveSeriesMapping() {
    if (!selectedSeries) return;
    setSavingMap(true);
    setErr(null);
    try {
      await authed(`/admin/cms/test-series/${selectedSeries.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          examId: editMapExamId || null,
          branchId: editMapExamId ? (editMapBranchId || null) : null,
        }),
      });
      notify('Exam & branch mapping saved! Student dashboard updated.');
      await loadAll();
    } catch (e: any) {
      showErr(e, 'Could not update exam mapping');
    } finally {
      setSavingMap(false);
    }
  }

  async function createSeries(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    try {
      const created = await authed<any>('/admin/cms/test-series', {
        method: 'POST',
        body: JSON.stringify({
          title: seriesForm.title,
          description: seriesForm.description,
          examId: seriesForm.examId || undefined,
          branchId: seriesForm.examId && seriesForm.branchId ? seriesForm.branchId : undefined,
          subjectId: seriesForm.subjectId || undefined,
          accessType: seriesForm.accessType,
          defaultTotalMarks: seriesForm.defaultTotalMarks !== '' ? Number(seriesForm.defaultTotalMarks) : undefined,
          defaultNegativeMarks: seriesForm.defaultNegativeMarks !== '' ? Number(seriesForm.defaultNegativeMarks) : undefined,
          originalPricePaise: Math.max(0, Math.round(Number(seriesForm.originalPriceRupees || 0) * 100)),
          discountPricePaise: Math.max(0, Math.round(Number(seriesForm.discountPriceRupees || 0) * 100)),
          validityDays: Number(seriesForm.validityDays || 365),
          validityLabel: seriesForm.validityLabel.trim() || undefined,
          thumbnailUrl: seriesForm.thumbnailUrl.trim() || undefined,
          status: seriesForm.status,
          scheduledPublishAt: seriesForm.scheduledPublishAt || undefined,
        }),
      });
      setSeriesForm({
        ...seriesForm,
        title: '',
        description: '',
        originalPriceRupees: '',
        discountPriceRupees: '0',
        validityLabel: 'Till Exam',
        validityDays: '365',
        thumbnailUrl: '',
        scheduledPublishAt: '',
      });
      notify('Test Series created and mapped!');
      const refreshed = await loadAll();
      if (created?.id) {
        const found = refreshed.find((r) => r.id === created.id);
        if (found) openManageTests(found);
      }
    } catch (e: any) {
      showErr(e, 'Could not create test series');
    }
  }

  function openEditSeries(s: any) {
    setEditSeriesId(s.id);
    setEditSeriesForm({
      title: s.title || '',
      description: s.description || '',
      accessType: s.accessType || 'FREE',
      defaultTotalMarks: s.defaultTotalMarks != null ? String(s.defaultTotalMarks) : '',
      defaultNegativeMarks: s.defaultNegativeMarks != null ? String(s.defaultNegativeMarks) : '',
      originalPriceRupees: s.originalPricePaise ? String(Math.round(Number(s.originalPricePaise) / 100)) : '',
      discountPriceRupees: String(Math.round(Number(s.discountPricePaise || 0) / 100)),
      validityLabel: s.validityLabel || '',
      validityDays: String(s.validityDays || 365),
      thumbnailUrl: s.thumbnailUrl || '',
    });
  }

  async function saveEditSeries(e: React.FormEvent) {
    e.preventDefault();
    if (!editSeriesId) return;
    setErr(null);
    try {
      await authed(`/admin/cms/test-series/${editSeriesId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: editSeriesForm.title.trim(),
          description: editSeriesForm.description,
          accessType: editSeriesForm.accessType,
          defaultTotalMarks: editSeriesForm.defaultTotalMarks !== '' ? Number(editSeriesForm.defaultTotalMarks) : null,
          defaultNegativeMarks: editSeriesForm.defaultNegativeMarks !== '' ? Number(editSeriesForm.defaultNegativeMarks) : null,
          originalPricePaise: Math.max(0, Math.round(Number(editSeriesForm.originalPriceRupees || 0) * 100)),
          discountPricePaise: Math.max(0, Math.round(Number(editSeriesForm.discountPriceRupees || 0) * 100)),
          validityLabel: editSeriesForm.validityLabel.trim(),
          validityDays: Number(editSeriesForm.validityDays || 365),
          thumbnailUrl: editSeriesForm.thumbnailUrl.trim(),
        }),
      });
      setEditSeriesId(null);
      notify('Test series updated!');
      await loadAll();
    } catch (e: any) {
      showErr(e, 'Could not update test series');
    }
  }

  async function makeSeriesFree(s: any) {
    try {
      await authed(`/admin/cms/test-series/${s.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ accessType: 'FREE', discountPricePaise: 0 }),
      });
      notify(`"${s.title}" is now FREE.`);
      await loadAll();
    } catch (e: any) {
      showErr(e, 'Could not make test series free');
    }
  }

  async function updateSeriesStatus(id: string, status: string) {
    try {
      await authed(`/admin/cms/test-series/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
      notify(`Series status updated to ${status}`);
      await loadAll();
    } catch (e: any) {
      showErr(e, 'Could not update series status');
    }
  }

  async function duplicateSeries(id: string) {
    try {
      await authed(`/admin/cms/test-series/${id}/duplicate`, { method: 'POST' });
      notify('Test Series duplicated (including tests & questions) as draft.');
      await loadAll();
    } catch (e: any) {
      showErr(e, 'Could not duplicate test series');
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    try {
      if (deleteTarget.type === 'series') {
        await authed(`/admin/cms/test-series/${deleteTarget.id}`, { method: 'DELETE' });
        if (selectedSeries?.id === deleteTarget.id) {
          setSelectedSeries(null);
          setSelectedTest(null);
          setTests([]);
        }
        notify('Test Series deleted.');
        await loadAll();
      } else {
        await authed(`/admin/cms/tests/${deleteTarget.id}`, { method: 'DELETE' });
        if (selectedTest?.id === deleteTarget.id) setSelectedTest(null);
        if (selectedSeries) await loadTests(selectedSeries.id);
        await loadAll();
        notify('Test deleted.');
      }
    } catch (e: any) {
      showErr(e, 'Delete failed');
    } finally {
      setDeleteTarget(null);
    }
  }

  async function createTest(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedSeries) return;
    setErr(null);
    try {
      const created = await authed<any>(`/admin/cms/test-series/${selectedSeries.id}/tests`, {
        method: 'POST',
        body: JSON.stringify({
          ...testForm,
          durationMin: Number(testForm.durationMin),
          totalMarks: testForm.totalMarks !== '' ? Number(testForm.totalMarks) : undefined,
          marksPerQuestion: Number(testForm.marksPerQuestion),
          negativeMarks: Number(testForm.negativeMarks),
          scheduledPublishAt: testForm.scheduledPublishAt || undefined,
        }),
      });
      setTestForm({ ...testForm, title: '', instructions: '' });
      notify('Test added! Now click "Edit Questions" or upload CSV/Excel.');
      await loadTests(selectedSeries.id);
      await loadAll();
      if (created?.id) {
        setSelectedTest({ ...created, durationMin: Number(testForm.durationMin), questionCount: 0 });
      }
    } catch (e: any) {
      showErr(e, 'Could not add test');
    }
  }

  async function updateTestStatus(id: string, status: string) {
    try {
      await authed(`/admin/cms/tests/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
      notify(`Test marked ${status}`);
      if (selectedSeries) await loadTests(selectedSeries.id);
    } catch (e: any) {
      showErr(e, 'Could not update test status');
    }
  }

  async function addManualQuestion(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedTest) return;
    setErr(null);
    try {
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
      if (selectedSeries) await loadTests(selectedSeries.id);
    } catch (e: any) {
      showErr(e, 'Could not add question');
    }
  }

  async function attachFromBank() {
    if (!selectedTest || selectedBankIds.length === 0) return;
    setErr(null);
    try {
      const r = await authed<any>(`/admin/cms/tests/${selectedTest.id}/questions/from-bank`, {
        method: 'POST',
        body: JSON.stringify({ questionBankIds: selectedBankIds }),
      });
      notify(`Attached ${r.added} question(s) from Question Bank!`);
      setSelectedBankIds([]);
      if (selectedSeries) await loadTests(selectedSeries.id);
    } catch (e: any) {
      showErr(e, 'Could not attach questions');
    }
  }

  function onBulkFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setErr(null);
    setImportErrors([]);
    setUploadFileName(file.name);
    const lower = file.name.toLowerCase();
    const reader = new FileReader();
    if (lower.endsWith('.csv') || file.type === 'text/csv') {
      reader.onload = () => {
        setExcelBase64('');
        setCsvText(String(reader.result || '').replace(/^\uFEFF/, ''));
      };
      reader.readAsText(file, 'UTF-8');
    } else if (lower.endsWith('.xlsx')) {
      reader.onload = () => {
        setCsvText('');
        setExcelBase64(String(reader.result || ''));
      };
      reader.readAsDataURL(file);
    } else {
      setUploadFileName('');
      setExcelBase64('');
      e.target.value = '';
      setErr('Only .csv and .xlsx files are supported.');
    }
  }

  async function importBulkQuestions() {
    if (!selectedTest) return;
    if (!excelBase64 && !csvText.trim()) {
      setErr('Choose a .csv / .xlsx file or paste CSV rows first.');
      return;
    }
    setImporting(true);
    setErr(null);
    setImportErrors([]);
    try {
      const r = await authed<any>(`/admin/engineering/tests/${selectedTest.id}/questions/import-bulk`, {
        method: 'POST',
        body: JSON.stringify(excelBase64 ? { excelBase64 } : { csvText }),
      });
      const errs = Array.isArray(r.errors) ? r.errors : [];
      setImportErrors(errs);
      notify(`Imported ${r.importedRows}/${r.totalRows} questions${errs.length ? ` (${errs.length} row errors shown below)` : '!'}`);
      setCsvText('');
      setExcelBase64('');
      setUploadFileName('');
      if (fileInputRef.current) fileInputRef.current.value = '';
      if (selectedSeries) await loadTests(selectedSeries.id);
      await loadAll();
    } catch (e: any) {
      showErr(e, 'Bulk upload failed');
    } finally {
      setImporting(false);
    }
  }

  async function openPreview(testId: string) {
    try {
      const res = await authed<any>(`/admin/cms/tests/${testId}/preview`);
      setPreviewData(res);
    } catch (e: any) {
      showErr(e, 'Could not load test preview');
    }
  }

  async function openAttempts(testId: string) {
    try {
      const rows = await authed<any[]>(`/admin/cms/tests/${testId}/attempts`);
      setAttemptsData(rows);
    } catch (e: any) {
      showErr(e, 'Could not load attempts');
    }
  }

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl bg-secondary px-4 py-3 text-xs font-semibold text-white shadow-xl">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" /> {toast}
        </div>
      )}

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-2xl font-extrabold">
            <FileSpreadsheet className="h-6 w-6 text-primary" /> Test Series CMS Builder
          </h2>
          <p className="text-xs text-ink-muted">
            Create Test Series for any exam (GATE, SSC CGL, SSC JE, RRB Technician, RRB JE, PSU, State Exams), add tests &amp; upload CSV/Excel questions.
          </p>
        </div>
        <Link
          href="/dashboard/admin/exam-management"
          className="rounded-lg border border-primary/40 bg-primary/5 px-3 py-1.5 text-xs font-bold text-primary hover:bg-primary/10"
        >
          + Add New Exam / Branch
        </Link>
      </div>

      {err && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-danger">{err}</div>}

      {/* Create Test Series */}
      <form onSubmit={createSeries} className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900 md:grid-cols-3">
        <div className="flex flex-wrap items-center justify-between gap-2 md:col-span-3">
          <h3 className="text-sm font-bold">Create New Test Series</h3>
          <span className="text-[11px] text-ink-muted">
            Exam select karte hi student ke personalized dashboard me auto-map ho jayega.
          </span>
        </div>
        <input
          required
          placeholder="Test Series Title (e.g. SSC CGL Tier 1 Mock / RRB Technician CBT)"
          value={seriesForm.title}
          onChange={(e) => setSeriesForm({ ...seriesForm, title: e.target.value })}
          className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
        />
        <select
          value={seriesForm.examId}
          onChange={(e) => setSeriesForm({ ...seriesForm, examId: e.target.value, branchId: '' })}
          className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="">Assign Exam (GATE, SSC CGL, RRB Technician…)</option>
          {groupedExams.map(([cat, list]) => (
            <optgroup key={cat} label={cat}>
              {list.map((ex) => (
                <option key={ex.id} value={ex.id}>{ex.name}</option>
              ))}
            </optgroup>
          ))}
        </select>

        {createBranches.length > 0 ? (
          <select
            value={seriesForm.branchId}
            onChange={(e) => setSeriesForm({ ...seriesForm, branchId: e.target.value })}
            className="rounded-lg border border-primary/50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="">Select Branch (EC, EE, CS, CE, ME, IN…)</option>
            {createBranches.map((b) => (
              <option key={b.id} value={b.id}>{b.code} — {b.name}</option>
            ))}
          </select>
        ) : (
          <select
            value={seriesForm.subjectId}
            onChange={(e) => setSeriesForm({ ...seriesForm, subjectId: e.target.value })}
            className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="">Assign Subject (optional)</option>
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        )}

        <input placeholder="Description" value={seriesForm.description} onChange={(e) => setSeriesForm({ ...seriesForm, description: e.target.value })} className="rounded-lg border px-3 py-2 text-xs md:col-span-2 dark:border-slate-700 dark:bg-slate-800" />
        <input type="number" min={0} step="0.5" placeholder="Default Total Marks (e.g. 100)" value={seriesForm.defaultTotalMarks} onChange={(e) => setSeriesForm({ ...seriesForm, defaultTotalMarks: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
        <input type="number" min={0} step="0.05" placeholder="Default Negative Marking (e.g. 0.25)" value={seriesForm.defaultNegativeMarks} onChange={(e) => setSeriesForm({ ...seriesForm, defaultNegativeMarks: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
        <select
          value={seriesForm.accessType}
          onChange={(e) => {
            const next = e.target.value;
            setSeriesForm((prev) => ({
              ...prev,
              accessType: next,
              ...(next === 'FREE' ? { discountPriceRupees: '0' } : {}),
            }));
          }}
          className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="FREE">FREE</option>
          <option value="PAID">PAID / PASS</option>
        </select>
        <select value={seriesForm.status} onChange={(e) => setSeriesForm({ ...seriesForm, status: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
          <option value="draft">Save as Draft</option>
          <option value="published">Publish Now</option>
          <option value="scheduled">Schedule Publish</option>
        </select>
        {seriesForm.status === 'scheduled' && (
          <input type="datetime-local" value={seriesForm.scheduledPublishAt} onChange={(e) => setSeriesForm({ ...seriesForm, scheduledPublishAt: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
        )}
        <div className="md:col-span-3">
          <BatchPricingFields
            title={seriesForm.title}
            thumbnailUrl={seriesForm.thumbnailUrl}
            originalPriceRupees={seriesForm.originalPriceRupees}
            priceRupees={seriesForm.discountPriceRupees}
            validityLabel={seriesForm.validityLabel}
            validityDays={seriesForm.validityDays}
            showValidityDays
            isFree={seriesForm.accessType === 'FREE'}
            onFreeToggle={(nextIsFree) =>
              setSeriesForm((prev) => ({ ...prev, accessType: nextIsFree ? 'FREE' : 'PAID' }))
            }
            labelPrefix="Test Series"
            onChange={(patch) =>
              setSeriesForm((prev) => ({
                ...prev,
                ...(patch.thumbnailUrl !== undefined ? { thumbnailUrl: patch.thumbnailUrl } : {}),
                ...(patch.originalPriceRupees !== undefined ? { originalPriceRupees: patch.originalPriceRupees } : {}),
                ...(patch.priceRupees !== undefined ? { discountPriceRupees: patch.priceRupees } : {}),
                ...(patch.validityLabel !== undefined ? { validityLabel: patch.validityLabel } : {}),
                ...(patch.validityDays !== undefined ? { validityDays: patch.validityDays } : {}),
              }))
            }
            onError={setErr}
          />
        </div>
        <button type="submit" className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-white hover:bg-primary-dark md:col-span-3">
          <Plus className="h-4 w-4" /> Create Test Series
        </button>
      </form>

      {/* Selected Series -> Tests (PLACED RIGHT ABOVE THE TABLE SO IT IS IMMEDIATELY VISIBLE!) */}
      {selectedSeries && (
        <div ref={testsPanelRef} className="scroll-mt-20 space-y-4 rounded-xl border-2 border-primary bg-white p-5 shadow-lg dark:bg-slate-900">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3 dark:border-slate-800">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-lg font-extrabold">Tests in: {selectedSeries.title}</h3>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${selectedSeries.isPublished ? 'bg-emerald-100 text-success' : 'bg-amber-100 text-warning'}`}>
                  {selectedSeries.status || (selectedSeries.isPublished ? 'published' : 'draft')}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-ink-muted">
                Step 1: Exam/Branch map karein · Step 2: Test add karein · Step 3: Edit Questions pe click karke CSV/Excel upload karein.
              </p>
            </div>
            <button
              type="button"
              onClick={() => { setSelectedSeries(null); setSelectedTest(null); setTests([]); }}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-bold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              <X className="h-3.5 w-3.5" /> Close
            </button>
          </div>

          {/* Inline Exam / Branch Assignment */}
          <div className="flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
            <span className="text-xs font-bold">Exam Mapping:</span>
            <select
              value={editMapExamId}
              onChange={(e) => { setEditMapExamId(e.target.value); setEditMapBranchId(''); }}
              className="rounded-lg border px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="">— No Exam Assigned —</option>
              {groupedExams.map(([cat, list]) => (
                <optgroup key={cat} label={cat}>
                  {list.map((ex) => (
                    <option key={ex.id} value={ex.id}>{ex.name}</option>
                  ))}
                </optgroup>
              ))}
            </select>
            {editBranches.length > 0 && (
              <select
                value={editMapBranchId}
                onChange={(e) => setEditMapBranchId(e.target.value)}
                className="rounded-lg border border-primary/50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="">All Branches / Select Branch</option>
                {editBranches.map((b) => (
                  <option key={b.id} value={b.id}>{b.code} — {b.name}</option>
                ))}
              </select>
            )}
            <button
              type="button"
              disabled={savingMap}
              onClick={saveSeriesMapping}
              className="rounded-lg bg-secondary px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50 dark:bg-primary"
            >
              {savingMap ? 'Saving…' : 'Save Exam Mapping'}
            </button>
          </div>

          <form onSubmit={createTest} className="grid grid-cols-1 gap-2 md:grid-cols-4">
            <input required placeholder="New Test Title (e.g. GATE EC PYQ 2024 Mock 1)" value={testForm.title} onChange={(e) => setTestForm({ ...testForm, title: e.target.value })} className="rounded-lg border px-3 py-2 text-xs md:col-span-2 dark:border-slate-700 dark:bg-slate-800" />
            <input type="number" placeholder="Duration (min)" value={testForm.durationMin} onChange={(e) => setTestForm({ ...testForm, durationMin: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            <select value={testForm.accessType} onChange={(e) => setTestForm({ ...testForm, accessType: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
              <option value="free">Free</option>
              <option value="paid">Premium / Pass</option>
            </select>
            <input type="number" min={0} step="0.5" placeholder="Total Marks (e.g. 100)" value={testForm.totalMarks} onChange={(e) => setTestForm({ ...testForm, totalMarks: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            <input type="number" step="0.25" placeholder="Marks/Q" value={testForm.marksPerQuestion} onChange={(e) => setTestForm({ ...testForm, marksPerQuestion: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            <input type="number" min={0} step="0.05" placeholder="Negative Marks" value={testForm.negativeMarks} onChange={(e) => setTestForm({ ...testForm, negativeMarks: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            <select value={testForm.status} onChange={(e) => setTestForm({ ...testForm, status: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
              <option value="draft">Draft</option>
              <option value="published">Published</option>
              <option value="scheduled">Scheduled</option>
            </select>
            <button type="submit" className="rounded-lg bg-accent px-4 py-2 text-xs font-bold text-white hover:opacity-90">+ Add Test</button>
          </form>

          {loadingTests ? (
            <p className="py-4 text-center text-xs text-ink-muted">Loading tests…</p>
          ) : tests.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-300 p-5 text-center text-xs text-ink-muted dark:border-slate-700">
              Abhi is series me <strong>0 tests</strong> hain. Upar title enter karke <strong>+ Add Test</strong> dabayein.
            </div>
          ) : (
            <div className="space-y-2">
              {tests.map((t) => (
                <div
                  key={t.id}
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-xs ${
                    selectedTest?.id === t.id
                      ? 'border-primary bg-primary/5'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <div>
                    <p className="font-bold">
                      {t.title}{' '}
                      <span className={`ml-1 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${t.isPublished ? 'bg-emerald-100 text-success' : 'bg-amber-100 text-warning'}`}>
                        {t.status || (t.isPublished ? 'published' : 'draft')}
                      </span>
                    </p>
                    <p className="text-ink-muted">
                      {t.durationMin}m · Total: <strong>{t.totalMarks ?? '—'}</strong> marks · {t.questionCount} Qs · +{t.marksPerQuestion}/−{t.negativeMarks} · {t.attemptsCount} attempts · Avg {t.avgScore ?? '—'}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button type="button" onClick={() => openEditQuestions(t)} className="rounded bg-primary px-2.5 py-1 font-bold text-white">
                      {selectedTest?.id === t.id ? 'Editing Questions' : 'Edit Questions / CSV'}
                    </button>
                    <button type="button" onClick={() => openPreview(t.id)} className="inline-flex items-center gap-0.5 rounded border px-2 py-1 font-bold"><Eye className="h-3 w-3" /> Preview</button>
                    <button type="button" onClick={() => openAttempts(t.id)} className="rounded border px-2 py-1 font-bold">Attempts</button>
                    <button type="button" onClick={() => updateTestStatus(t.id, t.isPublished ? 'unpublished' : 'published')} className="rounded border px-2 py-1 font-bold">{t.isPublished ? 'Unpublish' : 'Publish'}</button>
                    <button type="button" onClick={() => setDeleteTarget({ type: 'test', id: t.id, title: t.title })} className="rounded border border-red-200 px-2 py-1 text-danger"><Trash2 className="h-3 w-3" /></button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Question Authoring & Bulk CSV/Excel Upload (ALSO ABOVE THE TABLE!) */}
      {selectedTest && (
        <div ref={questionPanelRef} className="scroll-mt-20 grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="space-y-4">
            <div className="space-y-3 rounded-xl border-2 border-accent/40 bg-white p-5 shadow-card dark:bg-slate-900">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="flex items-center gap-1.5 text-sm font-bold">
                    <Upload className="h-4 w-4 text-primary" /> Bulk Upload CSV / Excel → {selectedTest.title}
                  </h4>
                  <p className="text-[11px] text-ink-muted">
                    Supports MCQ, MSQ &amp; NAT (<code>.csv</code> or <code>.xlsx</code>). UTF-8 BOM &amp; reordered headers supported.
                  </p>
                </div>
                <button type="button" onClick={() => setSelectedTest(null)} className="rounded p-1 text-ink-muted hover:bg-slate-100 dark:hover:bg-slate-800">
                  <X className="h-4 w-4" />
                </button>
              </div>

              <CsvGuideBox
                variant="test"
                onLoadExample={(csv) => {
                  setCsvText(csv);
                  setExcelBase64('');
                }}
              />

              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                onChange={onBulkFile}
                className="block w-full rounded-lg border border-dashed border-primary/50 p-2 text-xs file:mr-3 file:rounded-md file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-white"
              />
              {uploadFileName && (
                <p className="text-[11px] font-semibold text-success">Ready to upload: {uploadFileName}</p>
              )}

              <textarea
                rows={3}
                value={csvText}
                onChange={(e) => { setCsvText(e.target.value); setExcelBase64(''); }}
                placeholder="Or paste CSV rows: type,stem,option_a,option_b,option_c,option_d,correct,explanation,marks,negative_marks"
                className="w-full rounded-lg border p-2 font-mono text-[10px] dark:border-slate-700 dark:bg-slate-800"
              />

              <button
                type="button"
                disabled={importing}
                onClick={importBulkQuestions}
                className="rounded-lg bg-accent px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
              >
                {importing ? 'Uploading…' : 'Upload & Import Questions'}
              </button>

              {importErrors.length > 0 && (
                <div className="max-h-36 overflow-y-auto rounded-lg border border-red-200 bg-red-50 p-2.5 text-[11px] text-danger">
                  <p className="font-bold">Row errors ({importErrors.length}):</p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4">
                    {importErrors.map((er, i) => (
                      <li key={i}>Row {er.row}: {er.reason}</li>
                    ))}
                  </ul>
                </div>
              )}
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

          <form onSubmit={addManualQuestion} className="space-y-2 rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <h4 className="text-sm font-bold">Add Single Question Manually → {selectedTest.title}</h4>
            <textarea required rows={3} placeholder="Question text" value={qForm.body} onChange={(e) => setQForm({ ...qForm, body: e.target.value })} className="w-full rounded-lg border p-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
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
            <textarea rows={2} placeholder="Detailed Explanation" value={qForm.explanation} onChange={(e) => setQForm({ ...qForm, explanation: e.target.value })} className="w-full rounded-lg border px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800" />
            <button type="submit" className="rounded-lg bg-primary px-4 py-2 text-xs font-bold text-white">Add Question</button>
          </form>
        </div>
      )}

      {/* Search & Filter Toolbar */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 shadow-card dark:border-slate-800 dark:bg-slate-900">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-ink-muted" />
          <input
            placeholder="Search series title or exam (e.g. ece, gate, ssc cgl, rrb)…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-lg border py-1.5 pl-8 pr-3 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
        </div>
        <select
          value={filterExamId}
          onChange={(e) => setFilterExamId(e.target.value)}
          className="rounded-lg border px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="">All Exams</option>
          {groupedExams.map(([cat, list]) => (
            <optgroup key={cat} label={cat}>
              {list.map((ex) => (
                <option key={ex.id} value={ex.id}>{ex.name}</option>
              ))}
            </optgroup>
          ))}
        </select>
        {demoCount > 0 && (
          <button
            type="button"
            onClick={() => setHideDemo((v) => !v)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-bold ${
              hideDemo ? 'border-primary bg-primary text-white' : 'border-slate-300 dark:border-slate-700'
            }`}
          >
            {hideDemo ? `Showing Custom Only (${demoCount} hidden)` : `Hide [DEMO] (${demoCount})`}
          </button>
        )}
        <span className="text-[11px] font-semibold text-ink-muted">
          Showing {filteredSeries.length} of {seriesList.length}
        </span>
      </div>

      {/* Series List */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 dark:bg-slate-800">
            <tr>
              <th className="px-4 py-3">Title</th>
              <th className="px-4 py-3">Exam / Branch / Subject</th>
              <th className="px-4 py-3">Access</th>
              <th className="px-4 py-3">Tests / Attempts</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredSeries.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-ink-muted">
                  No test series match your filter.
                </td>
              </tr>
            ) : (
              paginatedSeries.map((s) => (
                <tr key={s.id} className={selectedSeries?.id === s.id ? 'border-l-4 border-l-primary bg-primary-light/40 dark:bg-primary/10' : ''}>
                  <td className="px-4 py-3 font-bold">
                    <div className="flex items-center gap-2.5">
                      {s.thumbnailUrl ? (
                        <img src={resolveMediaUrl(s.thumbnailUrl)} alt={s.title} className="h-10 w-10 shrink-0 rounded-lg object-cover" />
                      ) : (
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-[10px] font-bold text-slate-400 dark:bg-slate-800">IMG</div>
                      )}
                      <span>{s.title}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-ink-muted">
                    {s.examName || '—'}{s.branchCode ? ` · ${s.branchCode}` : ''} / {s.subjectName || 'All'}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-bold">{s.accessType} {s.discountPricePaise > 0 ? `(${formatINR(s.discountPricePaise)})` : ''}</p>
                    {computeDiscountPercent(s.originalPricePaise, s.discountPricePaise) > 0 && (
                      <p className="text-[10px]">
                        <span className="text-slate-400 line-through">{formatINR(s.originalPricePaise)}</span>{' '}
                        <span className="font-bold text-emerald-600">({computeDiscountPercent(s.originalPricePaise, s.discountPricePaise)}% OFF)</span>
                      </p>
                    )}
                    {s.validityLabel && <p className="text-[10px] text-ink-muted">for {s.validityLabel}</p>}
                  </td>
                  <td className="px-4 py-3">
                    <p>{s.testsCount} tests · {s.attemptsCount} attempts</p>
                    {(s.defaultTotalMarks != null || s.defaultNegativeMarks != null) && (
                      <p className="text-[10px] text-ink-muted">
                        Total: <strong>{s.defaultTotalMarks ?? '—'}</strong>M · −{s.defaultNegativeMarks ?? 0} neg
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${s.isPublished ? 'bg-emerald-100 text-success' : 'bg-amber-100 text-warning'}`}>
                      {s.status || (s.isPublished ? 'published' : 'draft')}
                    </span>
                  </td>
                  <td className="flex flex-wrap gap-1.5 px-4 py-3">
                    <button type="button" onClick={() => openManageTests(s)} className="rounded bg-primary px-2 py-1 text-[10px] font-bold text-white">
                      {selectedSeries?.id === s.id ? 'Managing' : 'Manage Tests'}
                    </button>
                    {String(s.accessType || 'FREE').toUpperCase() !== 'FREE' && (
                      <button type="button" onClick={() => makeSeriesFree(s)} className="rounded border border-emerald-300 bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-700">
                        Make Free
                      </button>
                    )}
                    <button type="button" onClick={() => openEditSeries(s)} className="inline-flex items-center gap-0.5 rounded border px-2 py-1 text-[10px] font-bold"><Pencil className="h-3 w-3" /> Edit</button>
                    <button type="button" onClick={() => updateSeriesStatus(s.id, s.isPublished ? 'unpublished' : 'published')} className="rounded border px-2 py-1 text-[10px] font-bold">{s.isPublished ? 'Unpublish' : 'Publish'}</button>
                    <button type="button" onClick={() => duplicateSeries(s.id)} className="inline-flex items-center gap-0.5 rounded border px-2 py-1 text-[10px] font-bold"><Copy className="h-3 w-3" /> Dup</button>
                    <button type="button" onClick={() => setDeleteTarget({ type: 'series', id: s.id, title: s.title })} className="rounded border border-red-200 px-2 py-1 text-[10px] font-bold text-danger"><Trash2 className="h-3 w-3" /></button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        <div className="border-t border-slate-100 p-3 dark:border-slate-800">
          <PaginationBar
            page={seriesPage}
            pageSize={seriesPageSize}
            totalItems={filteredSeries.length}
            onPageChange={setSeriesPage}
            onPageSizeChange={setSeriesPageSize}
            pageSizeOptions={[10, 20, 50]}
            compact
            label="test series"
          />
        </div>
      </div>

      {/* Inline Edit Panel */}
      <InlineEditCard open={Boolean(editSeriesId)} title="Edit Test Series Image / Price / Offer" onClose={() => setEditSeriesId(null)}>
        <form onSubmit={saveEditSeries} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <input required placeholder="Test Series Title" value={editSeriesForm.title} onChange={(e) => setEditSeriesForm({ ...editSeriesForm, title: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 sm:col-span-2 lg:col-span-4" />
            <input placeholder="Description" value={editSeriesForm.description} onChange={(e) => setEditSeriesForm({ ...editSeriesForm, description: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800 sm:col-span-2" />
            <input type="number" min={0} step="0.5" placeholder="Default Total Marks" value={editSeriesForm.defaultTotalMarks} onChange={(e) => setEditSeriesForm({ ...editSeriesForm, defaultTotalMarks: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            <input type="number" min={0} step="0.05" placeholder="Default Negative Marks" value={editSeriesForm.defaultNegativeMarks} onChange={(e) => setEditSeriesForm({ ...editSeriesForm, defaultNegativeMarks: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            <select
              value={editSeriesForm.accessType}
              onChange={(e) => {
                const next = e.target.value;
                setEditSeriesForm((prev) => ({
                  ...prev,
                  accessType: next,
                  ...(next === 'FREE' ? { discountPriceRupees: '0' } : {}),
                }));
              }}
              className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="FREE">FREE</option>
              <option value="PAID">PAID / PASS</option>
            </select>
          </div>
          <BatchPricingFields
            title={editSeriesForm.title}
            thumbnailUrl={editSeriesForm.thumbnailUrl}
            originalPriceRupees={editSeriesForm.originalPriceRupees}
            priceRupees={editSeriesForm.discountPriceRupees}
            validityLabel={editSeriesForm.validityLabel}
            validityDays={editSeriesForm.validityDays}
            showValidityDays
            isFree={editSeriesForm.accessType === 'FREE'}
            onFreeToggle={(nextIsFree) =>
              setEditSeriesForm((prev) => ({ ...prev, accessType: nextIsFree ? 'FREE' : 'PAID' }))
            }
            labelPrefix="Test Series"
            onChange={(patch) =>
              setEditSeriesForm((prev) => ({
                ...prev,
                ...(patch.thumbnailUrl !== undefined ? { thumbnailUrl: patch.thumbnailUrl } : {}),
                ...(patch.originalPriceRupees !== undefined ? { originalPriceRupees: patch.originalPriceRupees } : {}),
                ...(patch.priceRupees !== undefined ? { discountPriceRupees: patch.priceRupees } : {}),
                ...(patch.validityLabel !== undefined ? { validityLabel: patch.validityLabel } : {}),
                ...(patch.validityDays !== undefined ? { validityDays: patch.validityDays } : {}),
              }))
            }
            onError={setErr}
          />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEditSeriesId(null)} className="rounded-lg border px-4 py-2 text-xs font-bold dark:border-slate-700">Cancel</button>
            <button type="submit" className="rounded-lg bg-primary px-5 py-2 text-xs font-bold text-white">Save Changes</button>
          </div>
        </form>
      </InlineEditCard>

      <Modal open={Boolean(previewData)} title={`Preview: ${previewData?.test?.title || ''}`} onClose={() => setPreviewData(null)}>
        <div className="max-h-[65vh] space-y-3 overflow-y-auto text-xs">
          {previewData?.questions?.length === 0 && (
            <p className="text-ink-muted">No questions in this test yet.</p>
          )}
          {previewData?.questions?.map((q: any, idx: number) => (
            <div key={q.id} className="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-bold">Q{idx + 1}. {q.body}</span>
                {q.questionType && q.questionType !== 'single_mcq' && (
                  <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-bold uppercase text-primary">
                    {q.questionType === 'multiple_correct' ? 'MSQ' : 'NAT'}
                  </span>
                )}
              </div>
              {q.questionType === 'numerical' ? (
                <p className="mt-1 font-bold text-success">
                  Answer: {q.numericalAnswer} (±{q.numericalTolerance ?? 0.01})
                </p>
              ) : (
                <ul className="mt-1 space-y-0.5 pl-3">
                  {q.options?.map((o: any) => (
                    <li key={o.id} className={o.isCorrect ? 'font-bold text-success' : ''}>
                      {o.isCorrect ? '✓ ' : '• '} {o.body}
                    </li>
                  ))}
                </ul>
              )}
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
