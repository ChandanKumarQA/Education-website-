import InfoPage from '@/components/InfoPage';

export default function CancellationPolicyPage() {
  return (
    <InfoPage
      eyebrow="Legal · Effective 30 December 2026"
      title="Cancellation Policy"
      subtitle="Understand how to cancel pending orders, subscriptions, and renewals across EngineersGuru."
      sections={[
        {
          heading: '1. Pending or Unpaid Orders',
          body: 'If you initiate a checkout for a Pass, course, or test series and do not complete payment, the order remains in Pending status and expires automatically without charging you or activating paid access.',
        },
        {
          heading: '2. Active Pass & Course Cancellation',
          body: 'EngineersGuru Pass plans are fixed-validity passes (e.g., 1, 3, 6, or 12 months) unless explicitly subscribed through an auto-renewing mobile app store billing plan. You may request cancellation of an active Pass or review your renewal rule anytime under Account → Pass.',
        },
        {
          heading: '3. Google Play & Apple App Store Subscriptions',
          body: 'Subscriptions purchased via Google Play Store or Apple App Store must be cancelled directly in your Google Play / Apple ID Subscriptions settings at least 24 hours before the renewal date, in accordance with platform policies.',
        },
        {
          heading: '4. Effect of Cancellation on Access',
          body: 'Cancellation stops any future renewal; it does not automatically issue a refund for the current active billing period unless eligible under our Refund Policy. Previous purchase receipts and test attempt history remain visible in your account.',
        },
        {
          heading: '5. Re-Subscribing After Cancellation or Expiry',
          body: 'You can purchase a new Pass or renew anytime from the Pass page. Your previously earned progress, attempt history, and individually valid purchased courses remain intact.',
        },
        {
          heading: '6. Need Cancellation Help?',
          body: 'Contact our support team using the clickable email or phone number listed in the footer along with your registered email and Order ID.',
        },
      ]}
    />
  );
}
