import InfoPage from '@/components/InfoPage';

export default function CancellationPolicyPage() {
  return (
    <InfoPage
      eyebrow="Legal"
      title="Cancellation Policy"
      subtitle="How subscription, course, and test series cancellations work on PrepArena."
      sections={[
        {
          heading: 'Subscription Cancellation',
          body: 'You may request cancellation of eligible plans from your Account → Pass section or via Contact Support. Active access remains governed by verified backend validity dates.',
        },
        {
          heading: 'Refund Eligibility',
          body: 'Refund decisions follow our Refund Policy. Approved refunds are processed back to the original payment method through the payment provider.',
        },
      ]}
    />
  );
}
