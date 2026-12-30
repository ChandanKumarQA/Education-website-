import Link from 'next/link';
import AppShell from '@/components/AppShell';

export default function InfoPage({
  eyebrow,
  title,
  subtitle,
  sections,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  sections: Array<{ heading: string; body: string }>;
}) {
  return (
    <AppShell>
      <div className="space-y-6 pb-8">
        <section className="rounded-2xl bg-gradient-to-r from-secondary via-primary to-accent p-6 text-white shadow-card sm:p-8">
          <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-100">{eyebrow}</p>
          <h1 className="mt-1 text-2xl font-black sm:text-3xl">{title}</h1>
          <p className="mt-1 max-w-2xl text-sm text-indigo-100">{subtitle}</p>
        </section>

        <div className="space-y-4">
          {sections.map((s) => (
            <section
              key={s.heading}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900"
            >
              <h2 className="text-base font-extrabold text-ink dark:text-white">{s.heading}</h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink-muted">{s.body}</p>
            </section>
          ))}
        </div>

        <div className="flex flex-wrap gap-3 text-xs font-bold">
          <Link href="/" className="rounded-lg bg-primary px-4 py-2 text-white">Back to Home</Link>
          <Link href="/contact" className="rounded-lg border border-slate-300 px-4 py-2 text-ink dark:border-slate-700 dark:text-white">Contact Support</Link>
        </div>
      </div>
    </AppShell>
  );
}
