'use client';

import { useEffect, useState } from 'react';
import { FileSpreadsheet, Layers, Package, Pencil, Plus, Trash2, Upload } from 'lucide-react';
import BatchPricingFields, { BatchCardPreview } from '@/components/admin/BatchPricingFields';
import CsvGuideBox from '@/components/admin/CsvGuideBox';
import Modal from '@/components/admin/Modal';
import { authed } from '@/services/api';

type Tab = 'branches' | 'subjects' | 'nodes' | 'packages' | 'questions';

export default function AdminEngineeringCmsPage() {
  const [tab, setTab] = useState<Tab>('branches');
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [exams, setExams] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [syllabus, setSyllabus] = useState<any[]>([]);
  const [nodes, setNodes] = useState<any[]>([]);
  const [packages, setPackages] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [seriesList, setSeriesList] = useState<any[]>([]);
  const [testsList, setTestsList] = useState<any[]>([]);

  // Forms
  const [brForm, setBrForm] = useState({ code: '', name: '', description: '', sortOrder: 0 });
  const [subForm, setSubForm] = useState({ code: '', name: '', subjectType: 'technical', sortOrder: 0 });
  const [sylForm, setSylForm] = useState({ examId: '', branchId: '', subjectId: '', categoryType: 'technical', stageLabel: '' });
  const [nodeForm, setNodeForm] = useState({ subjectId: '', parentId: '', name: '', sortOrder: 0 });
  const [pkgForm, setPkgForm] = useState({ name: '', packageType: 'exam_bundle', examId: '', branchId: '', validityDays: 365, validityLabel: 'Till Exam', thumbnailUrl: '', originalPriceRupees: '9999', priceRupees: '3999', description: '' });
  const [editPkgId, setEditPkgId] = useState<string | null>(null);
  const [editPkgForm, setEditPkgForm] = useState({ ...pkgForm });

  // Question / Bulk Import
  const [selSeriesId, setSelSeriesId] = useState('');
  const [selTestId, setSelTestId] = useState('');
  const [qForm, setQForm] = useState({
    questionType: 'single_mcq',
    examSubjectId: '',
    body: '',
    explanation: '',
    marks: 2,
    negativeMarks: 0.5,
    numericalAnswer: '',
    numericalTolerance: 0.05,
    partialCredit: false,
    optA: '', optB: '', optC: '', optD: '',
    corA: true, corB: false, corC: false, corD: false,
  });
  const [csvText, setCsvText] = useState('');
  const [uploadFileName, setUploadFileName] = useState('');
  const [excelBase64, setExcelBase64] = useState('');
  const [importErrors, setImportErrors] = useState<Array<{ row: number; message: string }>>([]);
  const [importing, setImporting] = useState(false);

  async function loadAll() {
    try {
      const [ex, br, su, sy, no, pk, co, ts] = await Promise.all([
        authed<any[]>('/admin/v2/exams').catch(() => []),
        authed<any[]>('/admin/engineering/branches').catch(() => []),
        authed<any[]>('/admin/engineering/subjects').catch(() => []),
        authed<any[]>('/admin/engineering/syllabus').catch(() => []),
        authed<any[]>('/admin/engineering/nodes').catch(() => []),
        authed<any[]>('/admin/engineering/packages').catch(() => []),
        authed<any[]>('/admin/cms/courses').catch(() => []),
        authed<any[]>('/admin/cms/test-series').catch(() => []),
      ]);
      setExams(ex);
      setBranches(br);
      setSubjects(su);
      setSyllabus(sy);
      setNodes(no);
      setPackages(pk);
      setCourses(co);
      setSeriesList(ts);
    } catch (e: any) {
      setErr(e.message);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    if (!selSeriesId) {
      setTestsList([]);
      return;
    }
    authed<any[]>(`/admin/cms/test-series/${selSeriesId}/tests`).then(setTestsList).catch(() => setTestsList([]));
  }, [selSeriesId]);

  function flash(ok?: string, fail?: string) {
    setMsg(ok || null);
    setErr(fail || null);
  }

  async function addBranch(e: React.FormEvent) {
    e.preventDefault();
    try {
      await authed('/admin/engineering/branches', { method: 'POST', body: JSON.stringify(brForm) });
      setBrForm({ code: '', name: '', description: '', sortOrder: 0 });
      flash('Branch created!');
      loadAll();
    } catch (ex: any) { flash(undefined, ex.message); }
  }

  async function addSubject(e: React.FormEvent) {
    e.preventDefault();
    try {
      await authed('/admin/engineering/subjects', { method: 'POST', body: JSON.stringify(subForm) });
      setSubForm({ code: '', name: '', subjectType: 'technical', sortOrder: 0 });
      flash('Subject added!');
      loadAll();
    } catch (ex: any) { flash(undefined, ex.message); }
  }

  async function mapSyllabus(e: React.FormEvent) {
    e.preventDefault();
    try {
      await authed('/admin/engineering/syllabus', { method: 'POST', body: JSON.stringify(sylForm) });
      flash('Subject mapped to Exam/Branch syllabus!');
      loadAll();
    } catch (ex: any) { flash(undefined, ex.message); }
  }

  async function addNode(e: React.FormEvent) {
    e.preventDefault();
    try {
      await authed('/admin/engineering/nodes', { method: 'POST', body: JSON.stringify(nodeForm) });
      setNodeForm({ ...nodeForm, name: '' });
      flash('Chapter/Topic created!');
      loadAll();
    } catch (ex: any) { flash(undefined, ex.message); }
  }

  async function addPackage(e: React.FormEvent) {
    e.preventDefault();
    try {
      await authed('/admin/engineering/packages', {
        method: 'POST',
        body: JSON.stringify({
          ...pkgForm,
          examId: pkgForm.examId || null,
          branchId: pkgForm.branchId || null,
          thumbnailUrl: pkgForm.thumbnailUrl.trim() || null,
          validityLabel: pkgForm.validityLabel.trim() || null,
          originalPricePaise: Math.max(0, Math.round(Number(pkgForm.originalPriceRupees || 0) * 100)),
          pricePaise: Math.max(0, Math.round(Number(pkgForm.priceRupees || 0) * 100)),
        }),
      });
      setPkgForm({ ...pkgForm, name: '', description: '', thumbnailUrl: '' });
      flash('Package created!');
      loadAll();
    } catch (ex: any) { flash(undefined, ex.message); }
  }

  function openEditPackage(p: any) {
    setEditPkgId(p.id);
    setEditPkgForm({
      name: p.name || '',
      packageType: p.packageType || 'exam_bundle',
      examId: p.examId || '',
      branchId: p.branchId || '',
      validityDays: Number(p.validityDays || 365),
      validityLabel: p.validityLabel || '',
      thumbnailUrl: p.thumbnailUrl || '',
      originalPriceRupees: p.originalPricePaise ? String(Math.round(Number(p.originalPricePaise) / 100)) : '',
      priceRupees: String(Math.round(Number(p.pricePaise || 0) / 100)),
      description: p.description || '',
    });
  }

  async function saveEditPackage(e: React.FormEvent) {
    e.preventDefault();
    if (!editPkgId) return;
    try {
      await authed(`/admin/engineering/packages/${editPkgId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: editPkgForm.name.trim(),
          description: editPkgForm.description,
          validityDays: Number(editPkgForm.validityDays || 365),
          validityLabel: editPkgForm.validityLabel.trim(),
          thumbnailUrl: editPkgForm.thumbnailUrl.trim(),
          originalPricePaise: Math.max(0, Math.round(Number(editPkgForm.originalPriceRupees || 0) * 100)),
          pricePaise: Math.max(0, Math.round(Number(editPkgForm.priceRupees || 0) * 100)),
        }),
      });
      setEditPkgId(null);
      flash('Package updated!');
      loadAll();
    } catch (ex: any) { flash(undefined, ex.message); }
  }

  async function addQuestion(e: React.FormEvent) {
    e.preventDefault();
    if (!selTestId) return flash(undefined, 'Select a test first.');
    try {
      const payload: any = {
        questionType: qForm.questionType,
        examSubjectId: qForm.examSubjectId || null,
        body: qForm.body,
        explanation: qForm.explanation,
        marks: Number(qForm.marks),
        negativeMarks: Number(qForm.negativeMarks),
        partialCredit: qForm.partialCredit,
      };
      if (qForm.questionType === 'numerical') {
        payload.numericalAnswer = Number(qForm.numericalAnswer);
        payload.numericalTolerance = Number(qForm.numericalTolerance);
      } else {
        payload.options = [
          { body: qForm.optA, isCorrect: qForm.corA },
          { body: qForm.optB, isCorrect: qForm.corB },
          ...(qForm.optC ? [{ body: qForm.optC, isCorrect: qForm.corC }] : []),
          ...(qForm.optD ? [{ body: qForm.optD, isCorrect: qForm.corD }] : []),
        ];
      }
      await authed(`/admin/engineering/tests/${selTestId}/questions`, { method: 'POST', body: JSON.stringify(payload) });
      setQForm({ ...qForm, body: '', explanation: '', numericalAnswer: '', optA: '', optB: '', optC: '', optD: '' });
      flash(`${qForm.questionType.toUpperCase()} question added to test!`);
    } catch (ex: any) { flash(undefined, ex.message); }
  }

  function onBulkFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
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
      flash(undefined, 'Only .csv and .xlsx files are supported.');
      setUploadFileName('');
      setExcelBase64('');
      e.target.value = '';
    }
  }

  async function runBulkImport() {
    if (!selTestId) return flash(undefined, 'Select a Test Series and Test first.');
    if (!excelBase64 && !csvText.trim()) return flash(undefined, 'Please choose a .csv / .xlsx file or paste CSV rows first.');
    setImporting(true);
    setImportErrors([]);
    try {
      const res = await authed<any>(`/admin/engineering/tests/${selTestId}/questions/import-bulk`, {
        method: 'POST',
        body: JSON.stringify({
          examSubjectId: qForm.examSubjectId || undefined,
          ...(excelBase64 ? { excelBase64 } : { csvText }),
        }),
      });
      const errs = Array.isArray(res.errors) ? res.errors : [];
      setImportErrors(errs);
      flash(
        `Imported ${res.importedRows}/${res.totalRows} questions${errs.length ? ` (${errs.length} row error${errs.length > 1 ? 's' : ''} below)` : ' successfully!'}.`,
      );
      setExcelBase64('');
      setUploadFileName('');
      if (selSeriesId) {
        authed<any[]>(`/admin/cms/test-series/${selSeriesId}/tests`).then(setTestsList).catch(() => null);
      }
    } catch (ex: any) {
      flash(undefined, ex.message || 'Bulk upload failed.');
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-black">Engineering CMS & Bulk Question Studio</h1>
        <p className="text-xs text-ink-muted">
          No-code management for Branches, Exam Syllabus, Subjects, Chapters/Topics, Packages (1/3/6/12m) and MCQ / MSQ / NAT Excel import.
        </p>
      </div>

      {msg && <div className="rounded-lg bg-green-50 p-3 text-xs font-bold text-success">{msg}</div>}
      {err && <div className="rounded-lg bg-red-50 p-3 text-xs font-bold text-danger">{err}</div>}

      <div className="flex flex-wrap gap-2">
        {[
          ['branches', 'Branches & Mapping', Layers],
          ['subjects', 'Subjects & Syllabus', Layers],
          ['nodes', 'Chapters & Topics', Layers],
          ['packages', 'Packages (1/3/6/12m)', Package],
          ['questions', 'MCQ/MSQ/NAT & Excel Upload', FileSpreadsheet],
        ].map(([k, label, Icon]: any) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold ${
              tab === k ? 'bg-primary text-white' : 'border bg-white text-ink dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
            }`}
          >
            <Icon className="h-3.5 w-3.5" /> {label}
          </button>
        ))}
      </div>

      {tab === 'branches' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <form onSubmit={addBranch} className="space-y-3 rounded-xl border bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-extrabold">Add New Engineering Branch</h2>
            <div className="grid grid-cols-2 gap-2">
              <input required placeholder="Code (e.g. AE, CH, PI)" value={brForm.code} onChange={(e) => setBrForm({ ...brForm, code: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
              <input required placeholder="Name (e.g. Aerospace Engg)" value={brForm.name} onChange={(e) => setBrForm({ ...brForm, name: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
            </div>
            <input placeholder="Description" value={brForm.description} onChange={(e) => setBrForm({ ...brForm, description: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
            <button type="submit" className="inline-flex items-center gap-1 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-white"><Plus className="h-3.5 w-3.5" /> Create Branch</button>
          </form>
          <div className="rounded-xl border bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-3 text-sm font-extrabold">Active Branches ({branches.length})</h2>
            <div className="space-y-2 text-xs">
              {branches.map((b) => (
                <div key={b.id} className="flex items-center justify-between rounded border p-2.5 dark:border-slate-800">
                  <div><span className="font-black text-primary">{b.code}</span> — <strong>{b.name}</strong></div>
                  <button type="button" onClick={async () => { await authed(`/admin/engineering/branches/${b.id}`, { method: 'DELETE' }); loadAll(); }} className="text-danger"><Trash2 className="h-4 w-4" /></button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'subjects' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="space-y-5">
            <form onSubmit={addSubject} className="space-y-3 rounded-xl border bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-sm font-extrabold">Create Subject</h2>
              <div className="grid grid-cols-2 gap-2">
                <input required placeholder="Code (e.g. EC-VLSI)" value={subForm.code} onChange={(e) => setSubForm({ ...subForm, code: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
                <input required placeholder="Subject Name" value={subForm.name} onChange={(e) => setSubForm({ ...subForm, name: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
              </div>
              <select value={subForm.subjectType} onChange={(e) => setSubForm({ ...subForm, subjectType: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-xs dark:bg-slate-800">
                <option value="technical">Technical</option>
                <option value="non_technical">Non-Technical</option>
                <option value="common">Common (GA / Engg Math / Env)</option>
              </select>
              <button type="submit" className="rounded-lg bg-primary px-4 py-2 text-xs font-bold text-white">Add Subject</button>
            </form>

            <form onSubmit={mapSyllabus} className="space-y-3 rounded-xl border bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-sm font-extrabold">Map Subject to Exam & Branch Syllabus</h2>
              <select required value={sylForm.examId} onChange={(e) => setSylForm({ ...sylForm, examId: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-xs dark:bg-slate-800">
                <option value="">Select Exam</option>
                {exams.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
              </select>
              <select value={sylForm.branchId} onChange={(e) => setSylForm({ ...sylForm, branchId: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-xs dark:bg-slate-800">
                <option value="">All Branches / Common</option>
                {branches.map((b) => <option key={b.id} value={b.id}>{b.code} — {b.name}</option>)}
              </select>
              <select required value={sylForm.subjectId} onChange={(e) => setSylForm({ ...sylForm, subjectId: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-xs dark:bg-slate-800">
                <option value="">Select Subject</option>
                {subjects.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.code})</option>)}
              </select>
              <input placeholder="Stage label (Paper 1 / CBT 2 / Technical)" value={sylForm.stageLabel} onChange={(e) => setSylForm({ ...sylForm, stageLabel: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
              <button type="submit" className="rounded-lg bg-accent px-4 py-2 text-xs font-bold text-white">Map to Syllabus</button>
            </form>
          </div>

          <div className="max-h-[540px] overflow-y-auto rounded-xl border bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-3 text-sm font-extrabold">Syllabus Mappings ({syllabus.length})</h2>
            <div className="space-y-1.5 text-xs">
              {syllabus.slice(0, 120).map((m) => (
                <div key={m.id} className="flex items-center justify-between rounded border p-2 dark:border-slate-800">
                  <span><strong>{m.examName}</strong> · {m.branchCode || 'COMMON'} · {m.subjectName} <em className="text-ink-muted">({m.stageLabel || m.categoryType})</em></span>
                  <button type="button" onClick={async () => { await authed(`/admin/engineering/syllabus/${m.id}`, { method: 'DELETE' }); loadAll(); }} className="text-danger"><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'nodes' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <form onSubmit={addNode} className="space-y-3 rounded-xl border bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-extrabold">Add Chapter or Topic</h2>
            <select required value={nodeForm.subjectId} onChange={(e) => setNodeForm({ ...nodeForm, subjectId: e.target.value, parentId: '' })} className="w-full rounded-lg border px-3 py-2 text-xs dark:bg-slate-800">
              <option value="">Select Subject</option>
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <select value={nodeForm.parentId} onChange={(e) => setNodeForm({ ...nodeForm, parentId: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-xs dark:bg-slate-800">
              <option value="">Top-Level Chapter (no parent)</option>
              {nodes.filter((n) => n.subjectId === nodeForm.subjectId && !n.parentId).map((ch) => (
                <option key={ch.id} value={ch.id}>Topic inside: {ch.name}</option>
              ))}
            </select>
            <input required placeholder="Chapter / Topic name" value={nodeForm.name} onChange={(e) => setNodeForm({ ...nodeForm, name: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
            <button type="submit" className="rounded-lg bg-primary px-4 py-2 text-xs font-bold text-white">Save Node</button>
          </form>
          <div className="max-h-[460px] overflow-y-auto rounded-xl border bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-3 text-sm font-extrabold">Chapters & Topics ({nodes.length})</h2>
            <div className="space-y-1.5 text-xs">
              {nodes.map((n) => (
                <div key={n.id} className="flex items-center justify-between rounded border p-2 dark:border-slate-800">
                  <span><span className="font-bold text-primary">{n.subjectName}</span> · {n.parentId ? '↳ Topic: ' : 'Chapter: '}<strong>{n.name}</strong></span>
                  <button type="button" onClick={async () => { await authed(`/admin/engineering/nodes/${n.id}`, { method: 'DELETE' }); loadAll(); }} className="text-danger"><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'packages' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <form onSubmit={addPackage} className="space-y-3 rounded-xl border bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-extrabold">Create Course / Exam Package</h2>
            <input required placeholder="Package Name (e.g. GATE ME 12-Month Pack)" value={pkgForm.name} onChange={(e) => setPkgForm({ ...pkgForm, name: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
            <div className="grid grid-cols-2 gap-2">
              <select value={pkgForm.packageType} onChange={(e) => setPkgForm({ ...pkgForm, packageType: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800">
                <option value="single_course">Individual Course Plan</option>
                <option value="exam_bundle">Exam-Wise Package</option>
                <option value="combined_bundle">Combined Package</option>
                <option value="test_series_bundle">Test Series Bundle</option>
              </select>
              <select value={pkgForm.validityDays} onChange={(e) => setPkgForm({ ...pkgForm, validityDays: Number(e.target.value) })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800">
                <option value={30}>1 Month (30 days)</option>
                <option value={90}>3 Months (90 days)</option>
                <option value={180}>6 Months (180 days)</option>
                <option value={365}>12 Months (365 days)</option>
                <option value={730}>24 Months (730 days)</option>
              </select>
            </div>
            <textarea placeholder="Description" value={pkgForm.description} onChange={(e) => setPkgForm({ ...pkgForm, description: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" rows={2} />
            <BatchPricingFields
              title={pkgForm.name}
              thumbnailUrl={pkgForm.thumbnailUrl}
              originalPriceRupees={pkgForm.originalPriceRupees}
              priceRupees={pkgForm.priceRupees}
              validityLabel={pkgForm.validityLabel}
              validityDays={String(pkgForm.validityDays)}
              labelPrefix="Package"
              onChange={(patch) =>
                setPkgForm((prev) => ({
                  ...prev,
                  ...(patch.thumbnailUrl !== undefined ? { thumbnailUrl: patch.thumbnailUrl } : {}),
                  ...(patch.originalPriceRupees !== undefined ? { originalPriceRupees: patch.originalPriceRupees } : {}),
                  ...(patch.priceRupees !== undefined ? { priceRupees: patch.priceRupees } : {}),
                  ...(patch.validityLabel !== undefined ? { validityLabel: patch.validityLabel } : {}),
                }))
              }
              onError={(msg) => flash(undefined, msg || undefined)}
            />
            <button type="submit" className="rounded-lg bg-primary px-4 py-2 text-xs font-bold text-white">Create Package</button>
          </form>
          <div className="space-y-3 rounded-xl border bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-extrabold">Active Packages ({packages.length}) — {courses.length} Courses Available</h2>
            {packages.map((p) => (
              <div key={p.id} className="space-y-2 rounded-xl border p-2.5 text-xs dark:border-slate-800">
                <BatchCardPreview
                  title={p.name}
                  thumbnailUrl={p.thumbnailUrl}
                  originalPricePaise={p.originalPricePaise}
                  pricePaise={p.pricePaise}
                  validityLabel={p.validityLabel}
                  validityDays={p.validityDays}
                />
                <div className="flex items-center justify-between px-1">
                  <span className="text-[11px] text-ink-muted">{p.validityDays}d · {p.itemsCount} items</span>
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => openEditPackage(p)} className="inline-flex items-center gap-1 rounded bg-primary/10 px-2.5 py-1 text-[11px] font-bold text-primary">
                      <Pencil className="h-3 w-3" /> Edit
                    </button>
                    <button type="button" onClick={async () => { await authed(`/admin/engineering/packages/${p.id}`, { method: 'DELETE' }); loadAll(); }} className="text-danger"><Trash2 className="h-4 w-4" /></button>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <Modal open={Boolean(editPkgId)} title="Edit Package" onClose={() => setEditPkgId(null)}>
            <form onSubmit={saveEditPackage} className="max-h-[75vh] space-y-3 overflow-y-auto pr-1">
              <input required placeholder="Package Name" value={editPkgForm.name} onChange={(e) => setEditPkgForm({ ...editPkgForm, name: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
              <textarea rows={2} placeholder="Description" value={editPkgForm.description} onChange={(e) => setEditPkgForm({ ...editPkgForm, description: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
              <BatchPricingFields
                title={editPkgForm.name}
                thumbnailUrl={editPkgForm.thumbnailUrl}
                originalPriceRupees={editPkgForm.originalPriceRupees}
                priceRupees={editPkgForm.priceRupees}
                validityLabel={editPkgForm.validityLabel}
                validityDays={String(editPkgForm.validityDays)}
                showValidityDays
                labelPrefix="Package"
                onChange={(patch) =>
                  setEditPkgForm((prev) => ({
                    ...prev,
                    ...(patch.thumbnailUrl !== undefined ? { thumbnailUrl: patch.thumbnailUrl } : {}),
                    ...(patch.originalPriceRupees !== undefined ? { originalPriceRupees: patch.originalPriceRupees } : {}),
                    ...(patch.priceRupees !== undefined ? { priceRupees: patch.priceRupees } : {}),
                    ...(patch.validityLabel !== undefined ? { validityLabel: patch.validityLabel } : {}),
                    ...(patch.validityDays !== undefined ? { validityDays: Number(patch.validityDays || 365) } : {}),
                  }))
                }
                onError={(msg) => flash(undefined, msg || undefined)}
              />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setEditPkgId(null)} className="rounded-lg border px-4 py-2 text-xs font-bold">Cancel</button>
                <button type="submit" className="rounded-lg bg-primary px-5 py-2 text-xs font-bold text-white">Save Changes</button>
              </div>
            </form>
          </Modal>
        </div>
      )}

      {tab === 'questions' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-3 rounded-xl border bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-3">
            <select value={selSeriesId} onChange={(e) => { setSelSeriesId(e.target.value); setSelTestId(''); }} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800">
              <option value="">1. Select Test Series</option>
              {seriesList.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
            </select>
            <select value={selTestId} onChange={(e) => setSelTestId(e.target.value)} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800">
              <option value="">2. Select Test</option>
              {testsList.map((t) => <option key={t.id} value={t.id}>{t.title} ({t.questionCount} Qs)</option>)}
            </select>
            <select value={qForm.examSubjectId} onChange={(e) => setQForm({ ...qForm, examSubjectId: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800">
              <option value="">3. Optional Subject Tag</option>
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <form onSubmit={addQuestion} className="space-y-3 rounded-xl border bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-sm font-extrabold">Add MCQ / MSQ / NAT Question</h2>
              <div className="grid grid-cols-3 gap-2">
                <select value={qForm.questionType} onChange={(e) => setQForm({ ...qForm, questionType: e.target.value })} className="rounded-lg border px-2 py-2 text-xs dark:bg-slate-800">
                  <option value="single_mcq">MCQ (Single)</option>
                  <option value="multiple_correct">MSQ (Multi Select)</option>
                  <option value="numerical">NAT (Numerical)</option>
                </select>
                <input type="number" step="0.5" placeholder="Marks" value={qForm.marks} onChange={(e) => setQForm({ ...qForm, marks: Number(e.target.value) })} className="rounded-lg border px-2 py-2 text-xs dark:bg-slate-800" />
                <input type="number" step="0.01" placeholder="Neg Marks" value={qForm.negativeMarks} onChange={(e) => setQForm({ ...qForm, negativeMarks: Number(e.target.value) })} className="rounded-lg border px-2 py-2 text-xs dark:bg-slate-800" />
              </div>
              <textarea required rows={2} placeholder="Question statement" value={qForm.body} onChange={(e) => setQForm({ ...qForm, body: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
              {qForm.questionType === 'numerical' ? (
                <div className="grid grid-cols-2 gap-2">
                  <input required type="number" step="any" placeholder="Exact Numerical Answer" value={qForm.numericalAnswer} onChange={(e) => setQForm({ ...qForm, numericalAnswer: e.target.value })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
                  <input type="number" step="any" placeholder="Tolerance (±)" value={qForm.numericalTolerance} onChange={(e) => setQForm({ ...qForm, numericalTolerance: Number(e.target.value) })} className="rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
                </div>
              ) : (
                <div className="space-y-2 text-xs">
                  {(['A', 'B', 'C', 'D'] as const).map((ltr) => (
                    <div key={ltr} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={(qForm as any)[`cor${ltr}`]}
                        onChange={(e) => {
                          if (qForm.questionType === 'single_mcq') {
                            setQForm({ ...qForm, corA: ltr === 'A', corB: ltr === 'B', corC: ltr === 'C', corD: ltr === 'D' });
                          } else {
                            setQForm({ ...qForm, [`cor${ltr}`]: e.target.checked } as any);
                          }
                        }}
                      />
                      <input
                        required={ltr === 'A' || ltr === 'B'}
                        placeholder={`Option ${ltr}`}
                        value={(qForm as any)[`opt${ltr}`]}
                        onChange={(e) => setQForm({ ...qForm, [`opt${ltr}`]: e.target.value } as any)}
                        className="flex-1 rounded border px-2 py-1.5 dark:bg-slate-800"
                      />
                    </div>
                  ))}
                </div>
              )}
              <textarea rows={2} placeholder="Detailed solution & explanation" value={qForm.explanation} onChange={(e) => setQForm({ ...qForm, explanation: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-xs dark:bg-slate-800" />
              <button type="submit" className="rounded-lg bg-primary px-4 py-2 text-xs font-bold text-white">Add Question</button>
            </form>

            <div className="space-y-3 rounded-xl border bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
              <h2 className="flex items-center gap-1.5 text-sm font-extrabold">
                <Upload className="h-4 w-4 text-accent" /> Bulk Upload via Excel (.xlsx) or CSV
              </h2>
              <CsvGuideBox
                variant="test"
                onLoadExample={(csv) => {
                  setCsvText(csv);
                  setExcelBase64('');
                }}
              />
              <input
                type="file"
                accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                onChange={onBulkFile}
                className="w-full rounded-lg border p-2 text-xs dark:bg-slate-800"
              />
              {uploadFileName && (
                <p className="text-xs font-bold text-primary">
                  Selected file: {uploadFileName} {excelBase64 ? '(Excel .xlsx ready)' : '(CSV loaded below)'}
                </p>
              )}
              <textarea rows={5} value={csvText} onChange={(e) => { setCsvText(e.target.value); setExcelBase64(''); }} placeholder="Or paste CSV rows here (header + MCQ/MSQ/NAT rows)..." className="w-full rounded-lg border px-3 py-2 font-mono text-[11px] dark:bg-slate-800" />
              <button type="button" disabled={importing} onClick={runBulkImport} className="rounded-lg bg-accent px-4 py-2 text-xs font-bold text-white disabled:opacity-50">
                {importing ? 'Importing...' : 'Import Questions to Selected Test'}
              </button>
              {importErrors.length > 0 && (
                <div className="max-h-36 overflow-y-auto rounded-lg border border-red-200 bg-red-50 p-2.5 text-[11px] text-danger">
                  <p className="font-bold mb-1">Row Errors ({importErrors.length}):</p>
                  {importErrors.slice(0, 15).map((er, idx) => (
                    <p key={idx}>Row {er.row}: {er.message}</p>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
