'use client';

import { useEffect, useState } from 'react';
import { AlertTriangle, TrendingUp } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { api, getAccessToken } from '@/services/api';

export default function RankPredictorPage() {
  const [configs, setConfigs] = useState<any[]>([]);
  const [configId, setConfigId] = useState('');
  const [marks, setMarks] = useState('');
  const [category, setCategory] = useState('UR');
  const [stateName, setStateName] = useState('');
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<any[]>('/rank-predictor/configs')
      .then((list) => {
        setConfigs(list);
        if (list[0]) setConfigId(list[0].id);
      })
      .catch(() => setConfigs([]));
  }, []);

  async function estimate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setResult(null);
    try {
      const res = await api<any>('/rank-predictor/estimate', {
        method: 'POST',
        token: getAccessToken(),
        body: JSON.stringify({ configId, marks: Number(marks), category, state: stateName || undefined }),
      });
      setResult(res);
    } catch (err: any) {
      setError(err.message);
    }
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl space-y-5">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold">
            <TrendingUp className="h-6 w-6 text-primary" /> Exam Rank & Cutoff Predictor
          </h1>
          <p className="text-sm text-ink-muted">Statistical estimate based on configured distributions and peer submissions.</p>
        </div>

        <form onSubmit={estimate} className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="text-xs font-bold">Examination</label>
            <select value={configId} onChange={(e) => setConfigId(e.target.value)} required className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
              {configs.map((c) => (
                <option key={c.id} value={c.id}>{c.title} {c.year} ({c.shift}) — Max {c.maxMarks}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-bold">Your Raw Marks</label>
            <input type="number" step="0.25" required value={marks} onChange={(e) => setMarks(e.target.value)} placeholder="e.g. 142.5" className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
          </div>
          <div>
            <label className="text-xs font-bold">Category</label>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800">
              {['UR', 'OBC', 'EWS', 'SC', 'ST'].map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="text-xs font-bold">State (optional)</label>
            <input value={stateName} onChange={(e) => setStateName(e.target.value)} placeholder="e.g. Rajasthan" className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
          </div>
          {error && <p className="sm:col-span-2 text-xs font-semibold text-danger">{error}</p>}
          <button type="submit" disabled={!configId} className="sm:col-span-2 rounded-xl bg-primary py-3 text-sm font-bold text-white hover:bg-primary-dark disabled:opacity-50">
            Estimate My Rank
          </button>
        </form>

        {result && (
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-lg bg-primary-light p-4 text-center dark:bg-primary/20">
                <p className="text-xs text-primary">Expected Rank Range</p>
                <p className="text-xl font-extrabold">{result.estimatedRankLow.toLocaleString()} – {result.estimatedRankHigh.toLocaleString()}</p>
              </div>
              <div className="rounded-lg bg-teal-50 p-4 text-center dark:bg-teal-950/30">
                <p className="text-xs text-accent">Estimated Percentile</p>
                <p className="text-xl font-extrabold">{result.estimatedPercentile}%</p>
              </div>
              <div className="rounded-lg bg-slate-50 p-4 text-center dark:bg-slate-800">
                <p className="text-xs text-ink-muted">Expected Cutoff ({category})</p>
                <p className="text-xl font-extrabold">
                  {result.expectedCutoffLow != null ? `${result.expectedCutoffLow} – ${result.expectedCutoffHigh}` : '—'}
                </p>
              </div>
            </div>
            {result.lowConfidenceWarning && (
              <p className="flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-xs text-warning dark:bg-amber-950/30">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                {result.lowConfidenceWarning}
              </p>
            )}
            <p className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-[11px] text-ink-muted dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
              <strong>Disclaimer:</strong> {result.disclaimer}
            </p>
          </div>
        )}
      </div>
    </AppShell>
  );
}
