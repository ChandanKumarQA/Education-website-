import InfoPage from '@/components/InfoPage';

export default function UserPolicyPage() {
  return (
    <InfoPage
      eyebrow="Legal"
      title="User Policy"
      subtitle="Acceptable use guidelines for students, educators, and visitors on PrepArena."
      sections={[
        {
          heading: 'Account Responsibility',
          body: 'Keep your login credentials confidential. Sharing paid accounts, attempting unauthorized scraping, or redistributing protected course videos or PDFs is strictly prohibited.',
        },
        {
          heading: 'Fair Exam Conduct',
          body: 'Tests, leaderboards, and rank predictions are designed for authentic learning. Abuse, automated submission tools, or tampering with test APIs may result in account suspension.',
        },
      ]}
    />
  );
}
