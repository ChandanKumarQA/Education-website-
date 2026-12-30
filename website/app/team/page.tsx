import InfoPage from '@/components/InfoPage';

export default function TeamPage() {
  return (
    <InfoPage
      eyebrow="Company"
      title="Our Team"
      subtitle="Educators, engineers, and product specialists committed to fair, structured exam preparation."
      sections={[
        {
          heading: 'Academic & Content Team',
          body: 'Our subject experts curate syllabus-aligned courses, practice banks, mock tests, and detailed solutions across engineering and general competitive examinations.',
        },
        {
          heading: 'Product & Engineering',
          body: 'Our platform team builds and maintains the responsive web portal, Android & iOS applications, real-time test engine, and centralized Admin CMS.',
        },
      ]}
    />
  );
}
