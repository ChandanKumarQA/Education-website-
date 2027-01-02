import InfoPage from '@/components/InfoPage';

export default function UserPolicyPage() {
  return (
    <InfoPage
      eyebrow="Legal · Effective 30 December 2026"
      title="User Policy"
      subtitle="Community standards, account security rules, and acceptable-use guidelines for all students, educators, and visitors on EngineersGuru."
      sections={[
        {
          heading: '1. Account Creation & Security',
          body: 'You must provide accurate information (name, email, and/or mobile number) when creating an account. You are solely responsible for maintaining the confidentiality of your password, OTPs, and signed-in sessions across Web, Android, and iOS.\n\nIf you suspect unauthorized access, log out from all devices immediately via Account Settings and contact Support.',
        },
        {
          heading: '2. Single-User Access & Anti-Sharing',
          body: 'Paid courses, test series, digital books, PDFs, and EngineersGuru Pass subscriptions are licensed for individual personal use only. Sharing login credentials, reselling account access, or exceeding the configured device limit of your plan may lead to temporary suspension or termination without refund.',
        },
        {
          heading: '3. Fair Examination & Leaderboard Conduct',
          body: 'Mock tests, live quizzes, and leaderboards are designed to give honest performance feedback. Using automated scripts, bots, multiple fake accounts, or attempting to intercept/manipulate test APIs, timers, or answers is strictly prohibited.',
        },
        {
          heading: '4. Content Protection & Anti-Piracy',
          body: 'Recording, screen-capturing, scraping, downloading restricted streams, or redistributing EngineersGuru video lectures, question banks, explanations, or PDF notes on Telegram, YouTube, WhatsApp, or other third-party platforms violates copyright law and may result in permanent account removal and legal action.',
        },
        {
          heading: '5. Respectful Communication (Doubts, Live Chat & Support)',
          body: 'When asking doubts, posting in live classes, or interacting with teachers and support staff, keep messages respectful and exam-focused. Abusive language, spam, promotional links, or misleading claims are prohibited and may be removed by moderators.',
        },
        {
          heading: '6. Policy Enforcement & Appeals',
          body: 'Accounts violating this User Policy may receive a warning, temporary suspension, or permanent ban depending on severity. If you believe an action was taken in error, email our support team (listed in the footer) with your registered email and details for review.',
        },
      ]}
    />
  );
}
