'use client';

import { Suspense } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import AppShell from '@/components/AppShell';
import PracticeRunner from '@/components/practice/PracticeRunner';

function SessionContent() {
  const params = useParams<{ setId: string }>();
  const search = useSearchParams();
  return <PracticeRunner setId={params?.setId || ''} initialReviewId={search.get('review')} />;
}

export default function PracticeSessionPage() {
  return (
    <AppShell>
      <Suspense fallback={<div className="p-10 text-center text-sm">Loading practice...</div>}>
        <SessionContent />
      </Suspense>
    </AppShell>
  );
}
