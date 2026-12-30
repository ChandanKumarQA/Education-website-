import type { Metadata } from 'next';
import { buildMetadata } from '@/lib/seo';
export const metadata: Metadata = buildMetadata({
  title: 'Books Library & Exam PDFs',
  description: 'Explore subject-wise digital books and exam preparation PDFs for SSC, Railways, GATE, Engineering and State Government exams.',
  path: '/books',
});
export default function Layout({ children }: { children: React.ReactNode }) { return children; }
