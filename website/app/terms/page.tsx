import InfoPage from '@/components/InfoPage';

export default function TermsPage() {
  return (
    <InfoPage
      eyebrow="Legal"
      title="Terms & Conditions"
      subtitle="Terms governing access to PrepArena website, mobile apps, courses, and test series."
      sections={[
        {
          heading: 'Platform License',
          body: 'Course videos, test series, mock papers, PDFs, and study notes are licensed for personal, non-commercial exam preparation only.',
        },
        {
          heading: 'Access & Subscriptions',
          body: 'Premium content access is verified server-side against active enrollments, package validity, or verified Pass subscriptions.',
        },
      ]}
    />
  );
}
