import type { Metadata } from 'next';
import { buildMetadata } from '@/lib/seo';
export const metadata: Metadata = buildMetadata({
  title: 'Engineering Exam Hub – SSC JE, RRB JE & GATE Preparation 2027',
  description: 'Branch-wise engineering exam preparation for Civil, Mechanical, Electrical, EC, CS and Instrumentation with MCQ, MSQ & NAT test engine.',
  path: '/engineering',
});
export default function Layout({ children }: { children: React.ReactNode }) { return children; }
