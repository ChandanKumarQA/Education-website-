import type { Metadata } from 'next';
import { buildMetadata } from '@/lib/seo';
export const metadata: Metadata = buildMetadata({
  title: 'All Competitive Exams – SSC, Railway, GATE, PSU & State Exams',
  description: 'Explore SSC JE, RRB JE, GATE (EC, IN, CS, CE, ME, EE), SSC CGL, RRB NTPC, State JE/AE, PSU, Banking, Teaching and Defence exams.',
  path: '/exams',
});
export default function Layout({ children }: { children: React.ReactNode }) { return children; }
