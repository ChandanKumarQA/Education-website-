import type { Metadata } from 'next';
import { buildMetadata } from '@/lib/seo';
export const metadata: Metadata = buildMetadata({
  title: 'Mock Test Series – SSC JE, RRB JE, GATE, SSC CGL & More',
  description: 'Practice free and full-length mock tests, chapter-wise tests, subject-wise tests and previous year papers with detailed solutions.',
  path: '/test-series',
});
export default function Layout({ children }: { children: React.ReactNode }) { return children; }
