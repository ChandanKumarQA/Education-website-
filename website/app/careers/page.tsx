import InfoPage from '@/components/InfoPage';

export default function CareersPage() {
  return (
    <InfoPage
      eyebrow="Careers"
      title="Careers – We Are Hiring"
      subtitle="Join PrepArena to build accessible competitive exam preparation for learners across India."
      sections={[
        {
          heading: 'Open Areas',
          body: 'We welcome applications from Subject Matter Experts (SSC JE, RRB JE, GATE, SSC CGL, Railways, Banking), Full-Stack Engineers, Mobile Engineers, QA Automation Engineers, and Video Educators.',
        },
        {
          heading: 'How to Apply',
          body: 'Send your CV, target role, and sample work via the Contact Support page or apply to become an educator through the Teacher Training program.',
        },
      ]}
    />
  );
}
