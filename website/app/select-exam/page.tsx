'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, CheckCircle2, Compass, RotateCcw, Search, Sparkles } from 'lucide-react';
import { api, authed, getAccessToken } from '@/services/api';

interface Branch {
  id: string;
  code: string;
  name: string;
}

interface Exam {
  id: string;
  name: string;
  shortName: string;
  categoryId: string;
  categoryName: string;
  requiresBranch: boolean;
  branches: Branch[];
}

export default function SelectExamPage() {
  const [categories, setCategories] = useState<any[]>([]);
  const [allExams, setAllExams] = useState<Exam[]>([]);
  const [popular, setPopular] = useState<Exam[]>([]);
  const [recent, setRecent] = useState<any[]>([]);

  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [examId, setExamId] = useState('');
  const [branchId, setBranchId] = useState('');
  const [addAsAdditional, setAddAsAdditional] = useState(false);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const mode = new URLSearchParams(window.location.search).get('mode');
    if (mode === 'add') setAddAsAdditional(true);

    Promise.all([
      api<any[]>('/exam-selection/categories'),
      api<Exam[]>('/exam-selection/exams'),
      api<Exam[]>('/exam-selection/popular'),
      getAccessToken() ? authed<any>('/exam-selection/me').catch(() => null) : Promise.resolve(null),
    ])
      .then(([cats, exs, pop, me]) => {
        setCategories(cats || []);
        setAllExams(exs || []);
        setPopular(pop || []);
        setRecent(me?.recentlySelected || []);
      })
      .catch((e) => setError(e.message || 'Could not load exams.'))
      .finally(() => setLoading(false));
  }, []);

  const filteredExams = allExams.filter((e) => {
    const matchesCat = !categoryId || e.categoryId === categoryId;
    const q = search.trim().toLowerCase();
    const matchesQ =
      !q ||
      e.name.toLowerCase().includes(q) ||
      (e.shortName || '').toLowerCase().includes(q) ||
      e.categoryName.toLowerCase().includes(q);
    return matchesCat && matchesQ;
  });

  const selectedCategory = categories.find((c) => c.id === categoryId);
  const selectedExam = allExams.find((e) => e.id === examId);
  const applicableBranches = selectedExam?.branches || [];
  const needsBranch = Boolean(selectedExam?.requiresBranch && applicableBranches.length > 0);
  const selectedBranch = applicableBranches.find((b) => b.id === branchId);

  function clearAll() {
    setSearch('');
    setCategoryId('');
    setExamId('');
    setBranchId('');
    setError(null);
  }

  function pickExamQuick(ex: Exam) {
    setCategoryId(ex.categoryId);
    setExamId(ex.id);
    setBranchId('');
    setError(null);
  }

  async function handleContinue() {
    setError(null);
    if (!examId) {
      setError('Please select your target exam first.');
      return;
    }
    if (needsBranch && !branchId) {
      setError(`Please select your engineering branch for ${selectedExam?.name}.`);
      return;
    }
    if (!getAccessToken()) {
      window.location.href = '/login';
      return;
    }
    setBusy(true);
    try {
      await authed('/exam-selection/me/select', {
        method: 'POST',
        body: JSON.stringify({
          examId,
          branchId: needsBranch ? branchId : null,
          setAsPrimary: !addAsAdditional,
        }),
      });
      window.location.href = '/dashboard';
    } catch (e: any) {
      setError(e.message || 'Could not save exam selection.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-indigo-50/40 to-teal-50/30 px-4 py-8 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/dashboard" className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline">
            <ArrowLeft className="h-4 w-4" /> Back to Dashboard
          </Link>
          <button
            type="button"
            onClick={clearAll}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-ink hover:border-primary dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Clear Selection
          </button>
        </div>

        {/* Hero Heading */}
        <div className="text-center">
          <div className="mx-auto mb-3 inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3.5 py-1 text-xs font-bold text-primary">
            <Compass className="h-3.5 w-3.5" /> Personalized Preparation Setup
          </div>
          <h1 className="text-3xl font-black tracking-tight text-secondary dark:text-white">
            Select Your Exam
          </h1>
          <p className="mt-1.5 text-sm text-ink-muted dark:text-slate-400">
            Choose your exam category, exam, and branch (if applicable). Your dashboard will show only content mapped to your selection.
          </p>
        </div>

        {/* Search */}
        <div className="relative mx-auto max-w-xl">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search exams (e.g. GATE, SSC JE, RRB JE, ISRO, BHEL, DRDO)..."
            className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-11 pr-4 text-sm shadow-sm focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/10 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </div>

        {loading ? (
          <div className="h-64 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
        ) : (
          <div className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900 sm:p-8">
            {/* Recently Selected */}
            {recent.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">Recently Selected Exams</p>
                <div className="flex flex-wrap gap-2">
                  {recent.map((r: any) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        setCategoryId(r.categoryId);
                        setExamId(r.examId);
                        setBranchId(r.branchId || '');
                      }}
                      className="rounded-full border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-bold text-accent hover:bg-teal-100"
                    >
                      {r.examShort || r.examName}{r.branchCode ? ` · ${r.branchCode}` : ''}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Popular Exams */}
            {popular.length > 0 && !search.trim() && (
              <div className="space-y-2">
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                  <Sparkles className="h-3.5 w-3.5 text-warning" /> Popular Exams
                </p>
                <div className="flex flex-wrap gap-2">
                  {popular.map((ex) => (
                    <button
                      key={ex.id}
                      type="button"
                      onClick={() => pickExamQuick(ex)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                        examId === ex.id
                          ? 'bg-primary text-white shadow-sm'
                          : 'border border-slate-200 bg-slate-50 text-ink hover:border-primary dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {ex.shortName || ex.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Step 1: Category */}
            <div className="space-y-2.5">
              <label htmlFor="cat-select" className="block text-sm font-extrabold">
                Step 1: Select Exam Category
              </label>
              <select
                id="cat-select"
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  setExamId('');
                  setBranchId('');
                }}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold focus:border-primary focus:bg-white dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="">All Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.examsCount})
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                {categories.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setCategoryId(c.id);
                      setExamId('');
                      setBranchId('');
                    }}
                    className={`rounded-xl border p-3 text-left text-xs transition ${
                      categoryId === c.id
                        ? 'border-primary bg-primary-light/60 font-bold text-primary dark:bg-primary/20'
                        : 'border-slate-200 hover:border-primary/40 dark:border-slate-700'
                    }`}
                  >
                    <p className="font-bold leading-snug">{c.name}</p>
                    <p className="mt-0.5 text-[10px] text-ink-muted">{c.examsCount} exams</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Step 2: Specific Exam */}
            <div className="space-y-2.5">
              <label htmlFor="exam-select" className="block text-sm font-extrabold">
                Step 2: Select Specific Exam
              </label>
              <select
                id="exam-select"
                value={examId}
                onChange={(e) => {
                  const chosen = allExams.find((x) => x.id === e.target.value);
                  setExamId(e.target.value);
                  if (chosen) setCategoryId(chosen.categoryId);
                  setBranchId('');
                  setError(null);
                }}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold focus:border-primary focus:bg-white dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="">-- Choose your exam ({filteredExams.length} available) --</option>
                {filteredExams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.name} ({ex.categoryName})
                  </option>
                ))}
              </select>
              {filteredExams.length === 0 && (
                <p className="text-xs text-ink-muted">No matching exams found. Try clearing your search filter.</p>
              )}
            </div>

            {/* Step 3: Branch (Conditional!) */}
            {needsBranch && (
              <div className="space-y-2.5">
                <label htmlFor="branch-select" className="block text-sm font-extrabold">
                  Step 3: Select Branch for {selectedExam?.name}
                </label>
                <select
                  id="branch-select"
                  value={branchId}
                  onChange={(e) => {
                    setBranchId(e.target.value);
                    setError(null);
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold focus:border-primary focus:bg-white dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="">-- Select Engineering Branch --</option>
                  {applicableBranches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.code})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Step 4: Confirmation Card */}
            {selectedExam && (!needsBranch || selectedBranch) && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-900 dark:bg-emerald-950/30">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" />
                  <div className="space-y-1 text-xs">
                    <p className="font-extrabold text-secondary dark:text-white">Step 4: Confirm Your Selection</p>
                    <p><strong>Category:</strong> {selectedCategory?.name || selectedExam.categoryName}</p>
                    <p><strong>Exam:</strong> {selectedExam.name}</p>
                    {selectedBranch && (
                      <p><strong>Branch:</strong> {selectedBranch.name} ({selectedBranch.code})</p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {recent.length > 0 && (
              <label className="flex items-center gap-2 text-xs font-semibold text-ink-muted">
                <input
                  type="checkbox"
                  checked={addAsAdditional}
                  onChange={(e) => setAddAsAdditional(e.target.checked)}
                  className="h-4 w-4 accent-primary"
                />
                <span>Keep my current primary exam & save this as an additional exam (multi-exam mode)</span>
              </label>
            )}

            {error && (
              <div role="alert" className="rounded-lg bg-red-50 p-3 text-xs font-bold text-danger">
                {error}
              </div>
            )}

            <div className="flex flex-wrap justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={clearAll}
                className="rounded-xl border border-slate-200 px-5 py-3 text-xs font-bold hover:border-primary dark:border-slate-700"
              >
                Reset
              </button>
              <button
                type="button"
                disabled={busy || !examId || (needsBranch && !branchId)}
                onClick={handleContinue}
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-primary-dark disabled:opacity-50"
              >
                {busy ? 'Saving...' : 'Continue to Dashboard'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
