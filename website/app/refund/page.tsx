import InfoPage from '@/components/InfoPage';

export default function RefundPage() {
  return (
    <InfoPage
      eyebrow="Legal"
      title="Refund Policy"
      subtitle="Transparent policy for Pass subscriptions, courses, and test series orders."
      sections={[
        {
          heading: 'Verification & Eligibility',
          body: 'Refund requests are reviewed by our finance team against order records and payment gateway status. Duplicate or failed charges are verified and reversed promptly.',
        },
        {
          heading: 'Processing Timeline',
          body: 'Approved refunds are initiated to the original payment method. Bank/UPI settlement timelines vary by payment provider.',
        },
      ]}
    />
  );
}
