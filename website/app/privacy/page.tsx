import InfoPage from '@/components/InfoPage';

export default function PrivacyPage() {
  return (
    <InfoPage
      eyebrow="Legal · Effective 30 December 2026"
      title="Privacy Policy"
      subtitle="How EngineersGuru collects, stores, protects, and lets you control your personal data across Web, Android, and iOS."
      sections={[
        {
          heading: '1. Information We Collect',
          body: '• Account Data: Name, email address, optional mobile number, and encrypted/hashed password (never stored in plain text).\n• Learning & Exam Data: Selected exam/branch preferences, test attempts, answers, scores, course watch progress, bookmarks, and submitted doubts.\n• Transaction Metadata: Order IDs, plan purchased, payment status, discount/coupon used, and invoice records. We do NOT store credit/debit card numbers, CVV, or UPI PINs.',
        },
        {
          heading: '2. Guest Browsing Privacy',
          body: 'Visitors can explore exams, syllabus, courses, test-series metadata, books, and current affairs without registering or logging in. Private student data, attempt histories, and payment details are never exposed to guest users or public APIs.',
        },
        {
          heading: '3. How We Use Your Data',
          body: 'We use your data strictly to authenticate sessions, synchronize courses/progress across Web & mobile, evaluate mock tests and leaderboards, verify paid access, send exam/class/payment notifications, prevent fraud, and improve platform reliability.',
        },
        {
          heading: '4. Cookies, Local Preferences & Third-Party Tools',
          body: 'We use browser storage/cookies to remember your light/dark theme, language preference (English / Hindi), and active session. Optional analytics tools (such as Google Analytics 4 or Google Tag Manager) run only when configured by the Admin. Optional Google Sign-In verifies your identity directly with Google’s official OAuth endpoint.',
        },
        {
          heading: '5. Security Practices',
          body: 'All traffic uses HTTPS encryption. Passwords are hashed using bcrypt, backend routes enforce role-based access control (RBAC), rate limiting protects authentication endpoints, and paid media access is gated server-side. Sensitive modifications generate audit logs.',
        },
        {
          heading: '6. Data Retention & Account Deletion',
          body: 'You can update your profile and request account deletion directly from Account Settings. Legal/financial records (such as invoices and payment verification logs) may be retained as required under applicable tax and accounting laws.',
        },
        {
          heading: '7. Data Sharing',
          body: 'We do not sell your personal information to third-party advertisers. Data is shared only with essential service providers (cloud hosting, database, payment gateway, email/SMS delivery, or video streaming) strictly to deliver platform services or when legally required.',
        },
        {
          heading: '8. Contact & Privacy Requests',
          body: 'For privacy questions, data correction, or account deletion assistance, reach out to our support email listed in the website footer during official office hours.',
        },
      ]}
    />
  );
}
