import InfoPage from '@/components/InfoPage';

export default function DisclaimerPage() {
  return (
    <InfoPage
      eyebrow="Legal"
      title="Disclaimer"
      subtitle="Important notices regarding exam notifications, rank predictions, and study materials."
      sections={[
        {
          heading: 'Not a Government Organization',
          body: 'PrepArena is an independent educational preparation platform and is not affiliated with SSC, RRB, GATE organizing institutes, UPSC, or any government department.',
        },
        {
          heading: 'Official Information & Estimates',
          body: 'Always verify exam dates, syllabus changes, and vacancies against official government notifications. Rank predictor outputs and sample/demo tests are illustrative estimates only.',
        },
      ]}
    />
  );
}
