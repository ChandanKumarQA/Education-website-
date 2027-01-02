import InfoPage from '@/components/InfoPage';

export default function DisclaimerPage() {
  return (
    <InfoPage
      eyebrow="Legal · Effective 30 December 2026"
      title="Disclaimer"
      subtitle="Important disclosures regarding government affiliations, exam notifications, demo content, and rank predictions."
      sections={[
        {
          heading: '1. No Government Affiliation',
          body: 'EngineersGuru is an independent, private educational technology platform. We are NOT affiliated with, endorsed by, or officially connected to SSC, RRB/Indian Railways, GATE organizing IITs/IISc, UPSC, IBPS, SBI, CTET, NDA, any PSU, or any Central/State Government recruitment body.',
        },
        {
          heading: '2. Official Notifications & Exam Dates',
          body: 'Exam dates, vacancies, eligibility criteria, age limits, fee structures, syllabi, and exam patterns displayed on EngineersGuru are compiled for student convenience. Always verify final details against the official recruitment notification published by the respective conducting authority.',
        },
        {
          heading: '3. Demo / Sample Content Disclosure',
          body: 'Items explicitly tagged as [DEMO] or Sample Content are illustrative practice materials created for platform testing and onboarding previews. They are NOT official previous year question papers and are not represented as exact exam leaks or guaranteed questions.',
        },
        {
          heading: '4. Rank Predictor & Cutoff Estimates',
          body: 'Rank Predictor tools and expected cutoff comparisons are statistical estimates based on user-entered scores and historical trends. Actual official ranks, normalization scores, and final selection cutoffs may vary significantly.',
        },
        {
          heading: '5. Machine Translation Notice (Hindi Toggle)',
          body: 'The optional English ↔ Hindi language toggle uses Google Translate for convenience. In case of any discrepancy in technical terminology, formulas, legal terms, or exam instructions, the original English text shall prevail.',
        },
        {
          heading: '6. No Guarantee of Selection',
          body: 'While EngineersGuru provides structured courses, mock tests, analytics, and study material to help you prepare effectively, we do not guarantee exam qualification, rank, or employment outcomes.',
        },
        {
          heading: '7. External Links & Third-Party Services',
          body: 'Links to official government portals, video streams, app stores, or social channels are provided for user convenience. EngineersGuru does not control third-party websites or their privacy practices.',
        },
      ]}
    />
  );
}
