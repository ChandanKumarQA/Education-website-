'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { authed } from '@/services/api';
import { DataTable } from '@/components/DataTable';
import { FormCard } from '@/components/FormCard';
import { SECTIONS } from '@/components/sections';

export default function Section() {
  const { role, section } = useParams<{ role: string; section: string }>();
  const nav = SECTIONS[role]; const cfg = nav?.[section];
  const [data, setData] = useState<any>(null); const [err, setErr] = useState<string | null>(null); const [loading, setLoading] = useState(false);
  const load = useCallback(async () => {
    if (!cfg?.list) return; setLoading(true); setErr(null);
    try { setData(await authed(cfg.list)); } catch (e: any) { setErr(e.message); } finally { setLoading(false); }
  }, [cfg]);
  useEffect(() => { load(); }, [load]);
  if (!cfg) return <p>Unknown section.</p>;
  const rows = Array.isArray(data) ? data : data ? [data] : [];
  return (<div className="grid gap-6 md:grid-cols-[220px_1fr]">
    <aside className="space-y-1">{Object.entries(nav).map(([k, s]) => (
      <Link key={k} href={`/dashboard/${role}/${k}`} className={`block rounded px-3 py-2 ${k === section ? 'bg-navy-900 text-white' : 'hover:bg-slate-100'}`}>{s.label}</Link>))}</aside>
    <section><h1 className="mb-4 text-2xl font-bold text-navy-900">{cfg.label}</h1>
      {cfg.form?.map(f => <FormCard key={f.path + f.title} {...f} onDone={load} />)}
      {loading && <div className="h-24 animate-pulse rounded bg-slate-100" />}
      {err && <p className="text-red-600" role="alert">{err} {err.includes('Unauthorized') && <Link className="underline" href="/login">Log in</Link>}</p>}
      {cfg.list && !loading && !err && <DataTable rows={rows} />}
    </section></div>);
}
