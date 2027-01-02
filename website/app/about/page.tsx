import InfoPage from '@/components/InfoPage';

export default function AboutPage() {
  return (
    <InfoPage
      eyebrow="Company"
      title="About EngineersGuru"
      subtitle="Structured, affordable preparation for India’s competitive government & engineering exams."
      sections={[
        {
          heading: 'Our Mission',
          body: 'EngineersGuru helps students prepare for SSC, Railway, GATE, Engineering, PSU, State Government, Banking, Teaching, Defence & Police examinations with live mock tests, topic-wise courses, study notes, and performance analytics.',
        },
        {
          heading: 'One Platform Across Web, Android & iOS',
          body: 'All courses, test series, practice progress, and subscriptions synchronize across website and mobile applications through a single unified backend.',
        },
      ]}
    />
  );
}
