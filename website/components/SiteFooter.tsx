'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, Clock, Mail, MapPin, Phone, Smartphone } from 'lucide-react';
import { api } from '@/services/api';

interface CustomFooterLink {
  section: 'company' | 'products' | 'exams' | 'legal';
  label: string;
  href: string;
}

interface FooterConfig {
  platformName: string;
  addressLine1: string;
  cityStatePin: string;
  supportEmail: string;
  supportPhone: string;
  officeHours: string;
  copyrightYear: string;
  androidAppUrl: string;
  iosAppUrl: string;
  socialLinks: {
    instagram: string;
    youtube: string;
    facebook: string;
    telegram: string;
    whatsapp: string;
    linkedin: string;
    x: string;
  };
  customLinks: CustomFooterLink[];
}

const FALLBACK_CONFIG: FooterConfig = {
  platformName: 'PrepArena',
  addressLine1: '',
  cityStatePin: 'India',
  supportEmail: 'support@preparena.in',
  supportPhone: '',
  officeHours: '10 AM to 7 PM (Monday to Sunday)',
  copyrightYear: '2026',
  androidAppUrl: '',
  iosAppUrl: '',
  socialLinks: {
    instagram: '',
    youtube: '',
    facebook: '',
    telegram: '',
    whatsapp: '',
    linkedin: '',
    x: '',
  },
  customLinks: [],
};

const COMPANY_LINKS = [
  { label: 'About Us', href: '/about' },
  { label: 'Contact Us', href: '/contact' },
  { label: 'Careers – We Are Hiring', href: '/careers' },
  { label: 'Teach Online With Us', href: '/teacher-training' },
  { label: 'Become an Instructor', href: '/teacher-training#apply' },
  { label: 'Media & Press', href: '/media' },
  { label: 'Sitemap', href: '/sitemap-page' },
  { label: 'Our Team', href: '/team' },
];

const PRODUCT_LINKS = [
  { label: 'Test Series', href: '/test-series' },
  { label: 'Live Tests & Quizzes', href: '/quizzes' },
  { label: 'Premium Pass', href: '/pass' },
  { label: 'Online Video Courses', href: '/courses' },
  { label: 'Practice Questions', href: '/practice' },
  { label: 'Live Classes', href: '/dashboard/student/live-classes' },
  { label: 'Study Materials', href: '/study-notes' },
  { label: 'Books & PDFs', href: '/books' },
  { label: 'Previous Year Papers', href: '/previous-papers' },
  { label: 'Exam Calendar', href: '/exam-calendar' },
  { label: 'Current Affairs', href: '/current-affairs' },
  { label: 'Daily GK & CA', href: '/current-affairs' },
  { label: 'Doubt Support', href: '/doubts' },
  { label: 'Refer & Earn', href: '/refer' },
];

const EXAM_LINKS = [
  { label: 'Engineering Exams Hub', href: '/engineering' },
  { label: 'SSC JE Preparation', href: '/exams/ssc-je' },
  { label: 'SSC JE Civil Online Preparation', href: '/exams/ssc-je/civil' },
  { label: 'SSC JE Mechanical Courses', href: '/exams/ssc-je/mechanical' },
  { label: 'SSC JE Electrical Courses', href: '/exams/ssc-je/electrical' },
  { label: 'RRB JE Preparation', href: '/exams/rrb-je' },
  { label: 'RRB JE Civil Test Series', href: '/exams/rrb-je/civil' },
  { label: 'RRB JE Mechanical Courses', href: '/exams/rrb-je/mechanical' },
  { label: 'RRB JE Electrical Courses', href: '/exams/rrb-je/electrical' },
  { label: 'GATE EC Mock Test Series', href: '/exams/gate/ec' },
  { label: 'GATE IN Preparation', href: '/exams/gate/in' },
  { label: 'GATE CS Practice Questions', href: '/exams/gate/cs' },
  { label: 'GATE CE Preparation', href: '/exams/gate/ce' },
  { label: 'GATE ME Preparation', href: '/exams/gate/me' },
  { label: 'GATE EE Preparation', href: '/exams/gate/ee' },
  { label: 'State JE Exams', href: '/exams/state-je' },
  { label: 'State AE Exams', href: '/exams/state-ae' },
  { label: 'PSU Recruitment Exams', href: '/exams?category=psu' },
  { label: 'SSC CGL Online Prep', href: '/exams/ssc-cgl' },
  { label: 'SSC CHSL Preparation', href: '/exams/ssc-chsl' },
  { label: 'SSC MTS Mock Tests', href: '/exams/ssc-mts' },
  { label: 'SSC GD Constable Prep', href: '/exams/ssc-gd' },
  { label: 'RRB NTPC Preparation', href: '/exams/rrb-ntpc' },
  { label: 'RRB Group D Mock Tests', href: '/exams/rrb-group-d' },
  { label: 'RRB ALP Preparation', href: '/exams/rrb-alp' },
  { label: 'Banking Exams (IBPS PO)', href: '/exams/ibps-po' },
  { label: 'Teaching Exams (CTET)', href: '/exams/ctet' },
  { label: 'Defence Exams (NDA)', href: '/exams/nda' },
  { label: 'State Government Exams', href: '/exams?category=state-psc' },
  { label: 'Other Government Exams', href: '/exams?category=other' },
];

const LEGAL_LINKS = [
  { label: 'User Policy', href: '/user-policy' },
  { label: 'Terms & Conditions', href: '/terms' },
  { label: 'Privacy Policy', href: '/privacy' },
  { label: 'Refund Policy', href: '/refund' },
  { label: 'Cancellation Policy', href: '/cancellation-policy' },
  { label: 'Disclaimer', href: '/disclaimer' },
];

const SOCIAL_META: Array<{
  key: keyof FooterConfig['socialLinks'];
  label: string;
  hover: string;
  path: string;
}> = [
  {
    key: 'instagram',
    label: 'Instagram',
    hover: 'hover:bg-pink-600 hover:border-pink-500',
    path: 'M7.75 2h8.5A5.75 5.75 0 0 1 22 7.75v8.5A5.75 5.75 0 0 1 16.25 22h-8.5A5.75 5.75 0 0 1 2 16.25v-8.5A5.75 5.75 0 0 1 7.75 2zm0 2A3.75 3.75 0 0 0 4 7.75v8.5A3.75 3.75 0 0 0 7.75 20h8.5A3.75 3.75 0 0 0 20 16.25v-8.5A3.75 3.75 0 0 0 16.25 4h-8.5zm8.75 1.5a1 1 0 1 1 0 2 1 1 0 0 1 0-2zM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  },
  {
    key: 'youtube',
    label: 'YouTube',
    hover: 'hover:bg-red-600 hover:border-red-500',
    path: 'M21.6 7.2a2.5 2.5 0 0 0-1.76-1.77C18.26 5 12 5 12 5s-6.26 0-7.84.43A2.5 2.5 0 0 0 2.4 7.2 26 26 0 0 0 2 12a26 26 0 0 0 .4 4.8 2.5 2.5 0 0 0 1.76 1.77C5.74 19 12 19 12 19s6.26 0 7.84-.43a2.5 2.5 0 0 0 1.76-1.77A26 26 0 0 0 22 12a26 26 0 0 0-.4-4.8zM10 15.2V8.8l5.5 3.2L10 15.2z',
  },
  {
    key: 'facebook',
    label: 'Facebook',
    hover: 'hover:bg-blue-600 hover:border-blue-500',
    path: 'M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.33-.04-1.56-.14-2.86-.14C11.93 2 10 3.66 10 6.7v2.8H7v4h3V22h4v-8.5z',
  },
  {
    key: 'telegram',
    label: 'Telegram',
    hover: 'hover:bg-sky-500 hover:border-sky-400',
    path: 'M21.8 4.6c.2-.9-.6-1.6-1.4-1.3L2.8 10.1c-.9.3-.9 1.6 0 1.9l4.5 1.5 1.7 5.4c.2.8 1.2 1 1.7.4l2.4-2.5 4.4 3.2c.7.5 1.7.1 1.9-.7L21.8 4.6zM9.2 13.2l8.5-5.3-6.6 6.8-.3 3.1-1.6-4.6z',
  },
  {
    key: 'whatsapp',
    label: 'WhatsApp Channel',
    hover: 'hover:bg-emerald-600 hover:border-emerald-500',
    path: 'M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.15l-.3-.18-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.25-.12-1.45-.72-1.68-.8-.22-.08-.38-.12-.54.12-.16.25-.62.8-.76.96-.14.16-.28.18-.52.06a6.7 6.7 0 0 1-3.32-2.9c-.25-.43.25-.4.72-1.33.08-.16.04-.3-.02-.42l-.76-1.82c-.2-.48-.4-.42-.55-.42h-.47c-.16 0-.42.06-.64.3a2.7 2.7 0 0 0-.84 2c0 1.18.86 2.32.98 2.48.12.16 1.69 2.58 4.1 3.62 1.52.66 2.12.71 2.88.6.46-.07 1.45-.6 1.65-1.16.2-.57.2-1.06.14-1.16-.06-.1-.22-.16-.47-.28z',
  },
  {
    key: 'linkedin',
    label: 'LinkedIn',
    hover: 'hover:bg-blue-700 hover:border-blue-600',
    path: 'M6.94 8.5H3.56V19h3.38V8.5zM5.25 3.5A1.97 1.97 0 1 0 5.25 7.44 1.97 1.97 0 0 0 5.25 3.5zM20.44 13.02c0-3.16-1.69-4.63-3.95-4.63a3.41 3.41 0 0 0-3.08 1.7V8.5h-3.38V19h3.38v-5.5c0-1.45.28-2.85 2.08-2.85 1.77 0 1.8 1.66 1.8 2.94V19h3.15v-5.98z',
  },
  {
    key: 'x',
    label: 'X (Twitter)',
    hover: 'hover:bg-slate-700 hover:border-slate-500',
    path: 'M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z',
  },
];

function FooterSection({
  id,
  title,
  openId,
  setOpenId,
  className = '',
  children,
}: {
  id: string;
  title: string;
  openId: string | null;
  setOpenId: (v: string | null) => void;
  className?: string;
  children: React.ReactNode;
}) {
  const isOpen = openId === id;
  return (
    <div className={className}>
      <button
        type="button"
        onClick={() => setOpenId(isOpen ? null : id)}
        aria-expanded={isOpen}
        className="flex w-full items-center justify-between border-b border-slate-800 py-3 text-left text-sm font-bold text-white md:cursor-default md:border-0 md:py-0 md:pb-3"
      >
        <span>{title}</span>
        <ChevronDown
          className={`h-4 w-4 text-slate-400 transition-transform md:hidden ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>
      <div className={`${isOpen ? 'block pb-4 pt-2' : 'hidden'} md:block`}>{children}</div>
    </div>
  );
}

export default function SiteFooter() {
  const [cfg, setCfg] = useState<FooterConfig>(FALLBACK_CONFIG);
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    api<FooterConfig>('/public/footer')
      .then((res) => {
        if (res && res.platformName) setCfg({ ...FALLBACK_CONFIG, ...res });
      })
      .catch(() => null);
  }, []);

  const extra = (sec: CustomFooterLink['section']) =>
    (cfg.customLinks || []).filter((l) => l.section === sec);

  const companyLinks = [...COMPANY_LINKS, ...extra('company')];
  const productLinks = [...PRODUCT_LINKS, ...extra('products')];
  const examLinks = [...EXAM_LINKS, ...extra('exams')];
  const legalLinks = [...LEGAL_LINKS, ...extra('legal')];

  const telHref = cfg.supportPhone
    ? `tel:${cfg.supportPhone.replace(/[^\d+]/g, '')}`
    : '';

  return (
    <footer
      aria-label="Site footer"
      className="border-t border-slate-800 bg-[#0F172A] text-slate-300 pb-20 lg:pb-0"
    >
      <div className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6 lg:py-14">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-12 lg:gap-8">
          {/* 1. Company Information */}
          <div className="space-y-4 lg:col-span-3">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <img
                src="/app-icon.png"
                alt={cfg.platformName}
                className="h-10 w-10 rounded-xl shadow-md ring-1 ring-white/10"
              />
              <div>
                <p className="text-lg font-extrabold tracking-tight text-white">
                  {cfg.platformName}
                </p>
                <p className="text-[10px] font-semibold uppercase tracking-widest text-indigo-300">
                  Exam Prep Platform
                </p>
              </div>
            </Link>

            <div className="space-y-2.5 text-xs leading-relaxed text-slate-300">
              <div className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-indigo-400" />
                <div>
                  <p className="font-semibold text-white">Registered Office</p>
                  {cfg.addressLine1 ? <p>{cfg.addressLine1}</p> : null}
                  <p>{cfg.cityStatePin || 'India'}</p>
                </div>
              </div>

              {cfg.supportEmail && (
                <div className="flex items-center gap-2">
                  <Mail className="h-4 w-4 shrink-0 text-indigo-400" />
                  <a
                    href={`mailto:${cfg.supportEmail}`}
                    className="transition-colors hover:text-indigo-400"
                  >
                    {cfg.supportEmail}
                  </a>
                </div>
              )}

              {cfg.supportPhone && (
                <div className="flex items-center gap-2">
                  <Phone className="h-4 w-4 shrink-0 text-indigo-400" />
                  <a
                    href={telHref}
                    className="transition-colors hover:text-indigo-400"
                  >
                    {cfg.supportPhone}
                  </a>
                </div>
              )}

              <div className="flex items-start gap-2">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-indigo-400" />
                <span>Office Hours: {cfg.officeHours}</span>
              </div>
            </div>
          </div>

          {/* 2. Company */}
          <FooterSection
            id="company"
            title="Company"
            openId={openId}
            setOpenId={setOpenId}
            className="lg:col-span-2"
          >
            <ul className="space-y-2 text-xs">
              {companyLinks.map((l) => (
                <li key={`${l.label}-${l.href}`}>
                  <Link
                    href={l.href}
                    className="transition-colors hover:text-indigo-400"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </FooterSection>

          {/* 3. Products & Services */}
          <FooterSection
            id="products"
            title="Products & Services"
            openId={openId}
            setOpenId={setOpenId}
            className="lg:col-span-2"
          >
            <ul className="space-y-2 text-xs">
              {productLinks.map((l) => (
                <li key={`${l.label}-${l.href}`}>
                  <Link
                    href={l.href}
                    className="transition-colors hover:text-indigo-400"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </FooterSection>

          {/* 4. Popular Exams (SEO-friendly 2-column grid) */}
          <FooterSection
            id="exams"
            title="Popular Exams"
            openId={openId}
            setOpenId={setOpenId}
            className="lg:col-span-3"
          >
            <ul className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
              {examLinks.map((l) => (
                <li key={`${l.label}-${l.href}`}>
                  <Link
                    href={l.href}
                    className="block truncate transition-colors hover:text-indigo-400"
                    title={l.label}
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </FooterSection>

          {/* 5. Our App & Follow Us On */}
          <div className="space-y-6 lg:col-span-2">
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-white">Prepare Anytime, Anywhere</h3>
              <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/80 p-3">
                <img
                  src="/app-icon.png"
                  alt={`${cfg.platformName} Mobile App`}
                  className="h-11 w-11 shrink-0 rounded-xl shadow"
                />
                <div className="text-[11px] leading-snug">
                  <p className="font-bold text-white">{cfg.platformName} App</p>
                  <p className="text-slate-400">Live tests, videos &amp; PDFs synced.</p>
                </div>
              </div>

              <div className="space-y-2">
                {cfg.androidAppUrl ? (
                  <a
                    href={cfg.androidAppUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-left transition hover:-translate-y-0.5 hover:border-indigo-500 hover:bg-slate-800"
                  >
                    <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 fill-emerald-400" aria-hidden="true">
                      <path d="M3 2.5v19l11-9.5L3 2.5zm12.4 8.3l2.6-2.2-10-5.7 7.4 7.9zm0 2.4l-7.4 7.9 10-5.7-2.6-2.2zm3.8-1.2l-2.3 1.9 2.3 1.9 2.3-1.3c.7-.4.7-1.2 0-1.6l-2.3-.9z" />
                    </svg>
                    <div className="leading-tight">
                      <span className="block text-[9px] uppercase tracking-wider text-slate-400">Get it on</span>
                      <span className="block text-xs font-bold text-white">Google Play</span>
                    </div>
                  </a>
                ) : (
                  <div
                    className="flex items-center gap-2.5 rounded-xl border border-slate-800 bg-slate-900/50 px-3 py-2 text-slate-400"
                    title="Play Store URL can be set from Admin → Public Visibility → Footer"
                  >
                    <Smartphone className="h-4 w-4 shrink-0 text-slate-500" />
                    <div className="leading-tight">
                      <span className="block text-[9px] uppercase tracking-wider">Android App</span>
                      <span className="block text-xs font-semibold text-slate-300">Coming to Play Store</span>
                    </div>
                  </div>
                )}

                {cfg.iosAppUrl ? (
                  <a
                    href={cfg.iosAppUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-left transition hover:-translate-y-0.5 hover:border-indigo-500 hover:bg-slate-800"
                  >
                    <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 fill-white" aria-hidden="true">
                      <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83zM15.96 6.32c.68-.83 1.14-1.98 1.01-3.13-.98.04-2.17.65-2.87 1.48-.62.72-1.17 1.9-1.02 3.02 1.1.08 2.2-.55 2.88-1.37z" />
                    </svg>
                    <div className="leading-tight">
                      <span className="block text-[9px] uppercase tracking-wider text-slate-400">Download on the</span>
                      <span className="block text-xs font-bold text-white">App Store</span>
                    </div>
                  </a>
                ) : (
                  <div
                    className="flex items-center gap-2.5 rounded-xl border border-slate-800 bg-slate-900/50 px-3 py-2 text-slate-400"
                    title="App Store URL can be set from Admin → Public Visibility → Footer"
                  >
                    <Smartphone className="h-4 w-4 shrink-0 text-slate-500" />
                    <div className="leading-tight">
                      <span className="block text-[9px] uppercase tracking-wider">iOS App</span>
                      <span className="block text-xs font-semibold text-slate-300">Coming to App Store</span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* 6. Follow Us On */}
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-white">Follow Us On</h3>
              <div className="flex flex-wrap gap-2">
                {SOCIAL_META.map((soc) => {
                  const href = cfg.socialLinks?.[soc.key] || '';
                  if (!href) {
                    return (
                      <span
                        key={soc.key}
                        aria-disabled="true"
                        aria-label={`${soc.label} (not configured yet)`}
                        title={`${soc.label} — configure URL in Admin → Public Visibility → Footer`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-800 bg-slate-900/50 text-slate-600"
                      >
                        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
                          <path d={soc.path} />
                        </svg>
                      </span>
                    );
                  }
                  return (
                    <a
                      key={soc.key}
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={soc.label}
                      title={soc.label}
                      className={`flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-300 transition hover:-translate-y-0.5 hover:text-white ${soc.hover}`}
                    >
                      <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
                        <path d={soc.path} />
                      </svg>
                    </a>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 7. Legal & Copyright Section */}
      <div className="border-t border-slate-800 bg-[#0B1120]">
        <div className="mx-auto flex max-w-[1280px] flex-col items-center justify-between gap-3 px-4 py-5 text-[11px] text-slate-400 sm:flex-row sm:px-6">
          <p className="text-center sm:text-left">
            Copyright © {cfg.copyrightYear || '2026'} <strong className="text-slate-200">{cfg.platformName}</strong>. All rights reserved.
          </p>
          <nav aria-label="Legal links" className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5">
            {legalLinks.map((l) => (
              <Link
                key={`${l.label}-${l.href}`}
                href={l.href}
                className="transition-colors hover:text-indigo-400"
              >
                {l.label}
              </Link>
            ))}
          </nav>
        </div>
      </div>
    </footer>
  );
}
