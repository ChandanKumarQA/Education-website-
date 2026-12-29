'use client';

import { useEffect, useState } from 'react';
import { ExternalLink, Newspaper } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { api, formatDateIST } from '@/services/api';

const CATEGORIES = ['', 'national', 'international', 'economy', 'science', 'sports', 'schemes', 'static_gk'];

export default function CurrentAffairsPage() {
  const [items, setItems] = useState<any[]>([]);
  const [cat, setCat] = useState('');

  useEffect(() => {
    api<any[]>(`/current-affairs${cat ? `?category=${cat}` : ''}`)
      .then(setItems)
      .catch(() => setItems([]));
  }, [cat]);

  return (
    <AppShell>
      <div className="space-y-5">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold">
            <Newspaper className="h-6 w-6 text-accent" /> GK & Current Affairs
          </h1>
          <p className="text-sm text-ink-muted">Daily news digests, government schemes, economy, science & static GK.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <button
              key={c || 'all'}
              type="button"
              onClick={() => setCat(c)}
              className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                cat === c ? 'bg-primary text-white' : 'border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900'
              }`}
            >
              {c ? c.replace('_', ' ') : 'All'}
            </button>
          ))}
        </div>
        {items.length === 0 ? (
          <p className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-ink-muted dark:border-slate-800 dark:bg-slate-900">
            No current affairs articles found.
          </p>
        ) : (
          <div className="space-y-4">
            {items.map((a) => (
              <article key={a.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="rounded bg-teal-50 px-2 py-0.5 font-bold uppercase text-accent dark:bg-teal-950/40">
                    {a.category}
                  </span>
                  <span className="text-ink-muted">{formatDateIST(a.publishedOn)}</span>
                </div>
                <h2 className="mt-2 text-base font-bold">{a.title}</h2>
                <p className="mt-2 text-sm text-ink-muted dark:text-slate-300">{a.body}</p>
                {a.sourceUrl && (
                  <a href={a.sourceUrl} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
                    Source <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
