/** @type {import('next').NextConfig} */
const nextConfig = {
  trailingSlash: false,
  images: {
    formats: ['image/avif', 'image/webp'],
    remotePatterns: [{ protocol: 'https', hostname: '**' }],
  },
  async redirects() {
    return [
      { source: '/practice-questions', destination: '/practice', permanent: true },
      { source: '/exams/ssc-je/ce', destination: '/exams/ssc-je/civil', permanent: true },
      { source: '/exams/ssc-je/me', destination: '/exams/ssc-je/mechanical', permanent: true },
      { source: '/exams/ssc-je/ee', destination: '/exams/ssc-je/electrical', permanent: true },
      { source: '/exams/rrb-je/ce', destination: '/exams/rrb-je/civil', permanent: true },
      { source: '/exams/rrb-je/me', destination: '/exams/rrb-je/mechanical', permanent: true },
      { source: '/exams/rrb-je/ee', destination: '/exams/rrb-je/electrical', permanent: true },
      { source: '/exams/rrb-je/ec', destination: '/exams/rrb-je/electronics', permanent: true },
    ];
  },
};

export default nextConfig;
