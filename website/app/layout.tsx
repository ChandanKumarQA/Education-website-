import './globals.css';

export const metadata = {
  title: 'PrepArena — Competitive Exam Preparation Platform',
  description:
    'Mock tests, previous year papers, live classes, study notes, current affairs, and Pass subscriptions for SSC, Railways, Banking, UPSC, Teaching, Defence, Police & Technical exams.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen bg-surface text-ink dark:bg-slate-950 dark:text-slate-100">
        {children}
      </body>
    </html>
  );
}
