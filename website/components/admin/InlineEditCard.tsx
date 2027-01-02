'use client';

import { useEffect, useRef } from 'react';
import { Pencil, X } from 'lucide-react';

interface InlineEditCardProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

export default function InlineEditCard({ open, title, onClose, children }: InlineEditCardProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open && ref.current) {
      ref.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [open, title]);

  if (!open) return null;

  return (
    <div
      ref={ref}
      className="scroll-mt-20 overflow-hidden rounded-2xl border-2 border-primary/40 bg-white shadow-lg dark:border-primary/50 dark:bg-slate-900"
    >
      <div className="flex items-center justify-between border-b border-indigo-100 bg-indigo-50/70 px-5 py-3.5 dark:border-slate-800 dark:bg-slate-800/80">
        <h3 className="flex items-center gap-2 text-sm font-extrabold text-secondary dark:text-white">
          <Pencil className="h-4 w-4 text-primary" /> {title}
        </h3>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-ink-muted hover:text-ink dark:border-slate-700 dark:bg-slate-900"
          aria-label="Close editor"
        >
          <X className="h-3.5 w-3.5" /> Close
        </button>
      </div>
      <div className="p-5 sm:p-6">{children}</div>
    </div>
  );
}
