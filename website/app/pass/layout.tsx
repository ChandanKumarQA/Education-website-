import type { Metadata } from 'next';
import { buildMetadata } from '@/lib/seo';
export const metadata: Metadata = buildMetadata({
  title: 'EngineersGuru Pass – One Subscription for All Competitive Exams',
  description: 'Compare Monthly, Quarterly, Half-Yearly and Yearly Pass plans to unlock mock tests, previous year papers, practice questions and study notes.',
  path: '/pass',
});
export default function Layout({ children }: { children: React.ReactNode }) { return children; }
