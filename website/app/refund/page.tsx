import InfoPage from '@/components/InfoPage';

export default function RefundPage() {
  return (
    <InfoPage
      eyebrow="Legal · Effective 30 December 2026"
      title="Refund Policy"
      subtitle="Clear, fair, and backend-verified refund rules for EngineersGuru Pass subscriptions, courses, packages, and test series."
      sections={[
        {
          heading: '1. General Principle',
          body: 'Because digital courses, test series, PDFs, and Pass subscriptions grant immediate electronic access upon payment verification, purchases are generally non-refundable once substantial content has been accessed—except in the eligible cases outlined below.',
        },
        {
          heading: '2. Eligible Cases for Refund',
          body: '• Duplicate Charge: Amount deducted more than once for the same order.\n• Failed Activation: Payment successfully debited from your bank/UPI/card, but the course/Pass did not activate after backend verification.\n• Technical Billing Error: Verified incorrect amount charged due to a system pricing error.\n• Unused Plan Within Review Window: Where explicitly covered by a promotional offer or store policy.',
        },
        {
          heading: '3. Non-Refundable Situations',
          body: '• Change of mind after downloading PDFs, watching multiple paid lectures, or attempting paid tests.\n• Account suspension due to violation of the User Policy (e.g., credential sharing or piracy).\n• Expired plans where validity has already elapsed.\n• Partial usage of discounted/coupon-applied bundles unless required by applicable law.',
        },
        {
          heading: '4. How to Request a Refund',
          body: 'Email our support team (email listed in the footer) with: (1) Registered email/mobile, (2) Order ID / Transaction ID, (3) Date and amount paid, and (4) Short reason with payment screenshot if applicable. Every request is verified against actual gateway and database records.',
        },
        {
          heading: '5. Refund Processing Timeline',
          body: 'Approved refunds are initiated to the original payment method within 5–7 business days. Final credit to your bank account, card statement, or UPI wallet depends on your bank/payment provider’s settlement cycle. Mobile store purchases (Google Play / Apple App Store) are governed by the respective store’s refund policies.',
        },
        {
          heading: '6. Access After Refund',
          body: 'Once a refund is approved and processed, the associated Pass, course, or test-series entitlement is revoked immediately on Web, Android, and iOS. Transaction history remains preserved for accounting transparency.',
        },
      ]}
    />
  );
}
