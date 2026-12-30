import type { Metadata } from 'next';
import { buildMetadata } from '@/lib/seo';
export const metadata: Metadata = buildMetadata({
  title: 'Daily Current Affairs & GK Updates',
  description: 'Stay updated with daily current affairs, static GK, national/international news, economy, science and government schemes for competitive exams.',
  path: '/current-affairs',
});
export default function Layout({ children }: { children: React.ReactNode }) { return children; }
