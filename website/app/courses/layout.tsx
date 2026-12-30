import type { Metadata } from 'next';
import { buildMetadata } from '@/lib/seo';
export const metadata: Metadata = buildMetadata({
  title: 'Online Courses & SuperCoaching for Govt. & Engineering Exams',
  description: 'Browse exam-wise and branch-wise video courses with syllabus previews, instructor details, free demo lectures and study notes.',
  path: '/courses',
});
export default function Layout({ children }: { children: React.ReactNode }) { return children; }
