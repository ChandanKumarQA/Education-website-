import InfoPage from '@/components/InfoPage';

export default function TermsPage() {
  return (
    <InfoPage
      eyebrow="Legal · Effective 30 December 2026"
      title="Terms & Conditions"
      subtitle="Terms governing access to and use of EngineersGuru’s website, Android & iOS applications, courses, test series, and subscriptions."
      sections={[
        {
          heading: '1. Acceptance of Terms',
          body: 'By browsing EngineersGuru as a guest, creating an account, attempting a test, or purchasing any course, package, or Pass subscription, you agree to these Terms & Conditions along with our Privacy Policy, User Policy, Refund Policy, and Cancellation Policy.',
        },
        {
          heading: '2. Platform Services & Content Accuracy',
          body: 'EngineersGuru provides competitive examination preparation tools including online mock tests, previous year papers (where marked), video courses, live classes, study notes, e-books, current affairs, and rank estimation tools.\n\nContent clearly labelled as [DEMO] or Sample Content is provided purely for practice and demonstration purposes and does not represent official past-year exam papers.',
        },
        {
          heading: '3. Account Eligibility & Registration',
          body: 'Users under 18 years of age should use EngineersGuru with the consent and supervision of a parent or legal guardian. You agree to maintain accurate contact information so we can deliver test results, payment confirmations, and important exam updates.',
        },
        {
          heading: '4. Pricing, Coupons, Payments & Taxes',
          body: 'All prices displayed on the platform are in Indian Rupees (INR) unless stated otherwise and are configurable by the Admin. Coupons are subject to expiry dates, plan eligibility, and usage limits.\n\nPayments are processed securely through authorized payment gateways (such as Razorpay on Web, or Google Play Billing / Apple In-App Purchase where applicable on mobile). EngineersGuru never activates paid subscriptions solely on client-side signals — access is granted only after verified backend payment confirmation.',
        },
        {
          heading: '5. Validity, Renewals & Expired Access',
          body: 'Each course, package, test series, or Pass specifies its validity period (e.g., 1 month, 3 months, 6 months, 12 months, or custom days). Once a Pass expires, Pass-gated content is automatically restricted by the backend until renewed. Individually purchased courses remain accessible for their own active validity period even if a Pass expires or you switch your selected exam.',
        },
        {
          heading: '6. Intellectual Property Rights',
          body: 'All original branding, EngineersGuru logos, software, UI designs, curated question banks, solutions, video courses, and study materials remain the intellectual property of EngineersGuru or its licensed educators. You are granted a limited, non-exclusive, non-transferable license for personal exam preparation only.',
        },
        {
          heading: '7. Service Availability & Updates',
          body: 'We strive for uninterrupted availability but may perform scheduled maintenance, security upgrades, or syllabus updates as exam patterns change. We reserve the right to update these Terms periodically; continued use after changes signifies acceptance.',
        },
        {
          heading: '8. Governing Law & Support',
          body: 'These Terms are governed by the applicable laws of India. For questions regarding these Terms, please contact our support team using the official email, phone number, and office hours displayed in the site footer.',
        },
      ]}
    />
  );
}
