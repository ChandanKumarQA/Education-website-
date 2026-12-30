import type { Metadata } from 'next';
import { buildMetadata } from '@/lib/seo';
export const metadata: Metadata = buildMetadata({
  title: 'Practice Questions Bank – Topic-Wise & Subject-Wise Drills',
  description: 'Sharpen your preparation with topic-wise practice questions, instant explanations and weak-topic performance tracking.',
  path: '/practice',
});
export default function Layout({ children }: { children: React.ReactNode }) { return children; }
