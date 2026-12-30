'use client';
import { useState } from 'react';
import { api } from '@/services/api';
export default function Register() {
  const [f, setF] = useState({ fullName: '', email: '', password: '' }); const [msg, setMsg] = useState<string | null>(null);
  async function go() { try { const r: any = await api('/auth/register', { method: 'POST', body: JSON.stringify(f) }); sessionStorage.setItem('access', r.accessToken); if (r.user) sessionStorage.setItem('user', JSON.stringify(r.user)); location.href = '/select-exam'; } catch (e: any) { setMsg(e.message); } }
  return (<div className="mx-auto max-w-sm space-y-3 py-12"><h1 className="text-2xl font-bold text-navy-900">Create account</h1>
    {(['fullName', 'email', 'password'] as const).map(k => <input key={k} className="w-full rounded border p-2" placeholder={k} type={k === 'password' ? 'password' : 'text'} value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value })} />)}
    <button onClick={go} className="w-full rounded bg-accent p-2 text-white">Register</button>{msg && <p role="alert" className="text-red-600">{msg}</p>}</div>);
}
