import InfoPage from '@/components/InfoPage';

export default function MediaPage() {
  return (
    <InfoPage
      eyebrow="Company"
      title="Media & Press"
      subtitle="Official announcements, product updates, and press resources for PrepArena."
      sections={[
        {
          heading: 'Press Inquiries',
          body: 'Journalists, education partners, and event organizers can reach our communications team via our official support email listed in the footer.',
        },
        {
          heading: 'Brand Guidelines',
          body: 'Use the official PrepArena name and app icon without alteration when referencing our web, Android, or iOS platform.',
        },
      ]}
    />
  );
}
