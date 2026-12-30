import InfoPage from '@/components/InfoPage';

export default function PrivacyPage() {
  return (
    <InfoPage
      eyebrow="Legal"
      title="Privacy Policy"
      subtitle="How PrepArena collects, protects, and uses your personal information."
      sections={[
        {
          heading: 'Data Protection',
          body: 'We do not store payment card numbers directly. Passwords are hashed securely, private student progress is protected behind authentication, and guest browsing never exposes private user or payment data.',
        },
        {
          heading: 'Your Controls',
          body: 'Logged-in students can manage their profile, exam preferences, and account deletion requests from the Account section.',
        },
      ]}
    />
  );
}
