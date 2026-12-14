'use client';
import { useState } from 'react';
import { authed } from '@/services/api';
export interface Field { name: string; label: string; type?: 'text' | 'number' | 'password' | 'datetime-local' | 'checkbox' | 'json' }
export function FormCard({ title, path, fields, onDone }: { title: string; path: string; fields: Field[]; onDone?: () => void }) {
  const [v, setV] = useState<Record<string, any>>({}); const [msg, setMsg] = useState<string | null>(null);
  async function submit() {
    setMsg(null);
    try {
      const body: Record<string, any> = {};
      for (const f of fields) {
        const x = v[f.name]; if (x === undefined || x === '') continue;
        body[f.name] = f.type === 'number' ? Number(x) : f.type === 'json' ? JSON.parse(x) : f.type === 'datetime-local' ? new Date(x).toISOString() : x;
      }
      await authed(path, { method: 'POST', body: JSON.stringify(body) }); setMsg('Saved'); setV({}); onDone?.();
    } catch (e: any) { setMsg(e.message); }
  }
  return (<div className="mb-6 rounded-xl border p-4"><h3 className="mb-2 font-semibold">{title}</h3>
    <div className="grid gap-2 md:grid-cols-2">{fields.map(f => (
      <label key={f.name} className="text-sm">{f.label}
        {f.type === 'checkbox'
          ? <input type="checkbox" className="ml-2" checked={!!v[f.name]} onChange={e => setV({ ...v, [f.name]: e.target.checked })} />
          : <input className="mt-1 w-full rounded border p-2" type={f.type === 'json' ? 'text' : f.type ?? 'text'} value={v[f.name] ?? ''} onChange={e => setV({ ...v, [f.name]: e.target.value })} />}
      </label>))}</div>
    <button onClick={submit} className="mt-3 rounded bg-accent px-4 py-2 text-white">Submit</button>
    {msg && <span role="status" className="ml-3 text-sm">{msg}</span>}</div>);
}
