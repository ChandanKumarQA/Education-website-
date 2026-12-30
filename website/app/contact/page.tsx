import InfoPage from '@/components/InfoPage';

export default function ContactPage() {
  return (
    <InfoPage
      eyebrow="Support"
      title="Contact Us"
      subtitle="Need help with your account, courses, test series, or Pass subscription? Reach our support team."
      sections={[
        {
          heading: 'Direct Support Channels',
          body: 'Use the official support email, clickable phone number, registered office address, and office hours displayed in the site footer below (configurable live by Admin).',
        },
        {
          heading: 'Registered Students',
          body: 'For faster resolution on payment orders, mock test issues, or doubt support, sign in and include your registered email or Order ID when contacting us.',
        },
      ]}
    />
  );
}
