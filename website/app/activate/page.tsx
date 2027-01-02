'use client';

import { useEffect, useState } from 'react';
import { KeyRound } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { authed, formatDateIST, getAccessToken } from '@/services/api';

export default function ActivatePage() {
  const [code, setCode] = useState('');
  const [preview, setPreview] = useState<any>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  function loadHistory() {
    if (!getAccessToken()) return;
    authed<any[]>('/activate/history').then(setHistory).catch(() => setHistory([]));
  }
  useEffect(() => {
    loadHistory();
  }, []);

  async function checkCode(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    setPreview(null);
    try {
      const p = await authed<any>('/activate/preview', { method: 'POST', body: JSON.stringify({ code }) });
      setPreview(p);
    } catch (e: any) {
      setErr(e.message);
    }
  }

  async function redeem() {
    setErr(null);
    setMsg(null);
    try {
      const r = await authed<any>('/activate/redeem', { method: 'POST', body: JSON.stringify({ code }) });
      setMsg(`Activated "${r.productName}" until ${formatDateIST(r.expiresAt)}!`);
      setPreview(null);
      setCode('');
      loadHistory();
    } catch (e: any) {
      setErr(e.message);
    }
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-2xl space-y-5">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold">
            <KeyRound className="h-6 w-6 text-primary" /> Activate Product Code
          </h1>
          <p className="text-sm text-ink-muted">Web activation for prepaid EngineersGuru codes (not available on iOS per App Store guideline 3.1.1).</p>
        </div>

        <form onSubmit={checkCode} className="space-y-3 rounded-xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <input
            required
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="Enter 12–16 character code"
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 font-mono text-sm uppercase dark:border-slate-700 dark:bg-slate-800"
          />
          {err && <p className="text-xs font-semibold text-danger">{err}</p>}
          {msg && <p className="text-xs font-semibold text-success">{msg}</p>}
          <button type="submit" className="rounded-lg bg-primary px-5 py-2.5 text-xs font-bold text-white">Verify Code</button>
          {preview && (
            <div className="rounded-lg border border-teal-200 bg-teal-50 p-4 text-xs dark:border-teal-900 dark:bg-teal-950/30">
              <p className="font-bold">{preview.productName}</p>
              <p className="mt-1">Validity: {preview.validityDays} days</p>
              <button type="button" onClick={redeem} className="mt-3 rounded-lg bg-accent px-4 py-2 font-bold text-white">Confirm & Activate</button>
            </div>
          )}
        </form>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-3 text-sm font-bold">Activation History</h2>
          {history.length === 0 ? (
            <p className="text-xs text-ink-muted">No redeemed codes yet.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {history.map((h) => (
                <div key={h.id} className="flex justify-between border-b border-slate-100 pb-2 last:border-0 dark:border-slate-800">
                  <span className="font-mono">{h.codeMasked} — {h.productName}</span>
                  <span>Expires {formatDateIST(h.expiresAt)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
