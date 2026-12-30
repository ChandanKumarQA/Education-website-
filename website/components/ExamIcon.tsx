'use client';

interface ExamIconProps {
  name: string;
  slug?: string;
  shortName?: string;
  categorySlug?: string;
  logoUrl?: string | null;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_MAP = {
  sm: 'h-9 w-9 text-[10px]',
  md: 'h-12 w-12 text-[11px]',
  lg: 'h-14 w-14 text-xs',
};

function getStyle(slug = '', name = '', cat = '') {
  const s = `${slug} ${name} ${cat}`.toLowerCase();

  // SSC Exams (Royal blue crest)
  if (s.includes('ssc')) {
    return {
      bg: 'from-blue-600 to-indigo-700',
      ring: 'ring-blue-200 dark:ring-blue-900',
      label: 'SSC',
      svg: (
        <svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current" strokeWidth={1.8}>
          <path d="M12 3l7 3v5c0 5-3.2 8.7-7 10-3.8-1.3-7-5-7-10V6l7-3z" />
          <path d="M8.5 11.5h7M12 8v7" strokeLinecap="round" />
        </svg>
      ),
    };
  }
  // Railway / RRB Exams (Crimson rail emblem)
  if (s.includes('rrb') || s.includes('railway') || s.includes('ntpc') && !s.includes('psu')) {
    return {
      bg: 'from-red-600 to-rose-700',
      ring: 'ring-red-200 dark:ring-red-900',
      label: 'RRB',
      svg: (
        <svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current" strokeWidth={1.8}>
          <rect x="6" y="3" width="12" height="13" rx="3" />
          <path d="M6 10h12M9 16l-2 4M15 16l2 4M9.5 13h.01M14.5 13h.01" strokeLinecap="round" />
        </svg>
      ),
    };
  }
  // GATE (Deep indigo hexagon engineering gear)
  if (s.includes('gate')) {
    return {
      bg: 'from-indigo-700 to-cyan-600',
      ring: 'ring-indigo-200 dark:ring-indigo-900',
      label: 'GATE',
      svg: (
        <svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current" strokeWidth={1.8}>
          <path d="M12 2.5l8 4.6v9.8l-8 4.6-8-4.6V7.1L12 2.5z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      ),
    };
  }
  // ISRO (Saffron / Blue orbital rocket)
  if (s.includes('isro')) {
    return {
      bg: 'from-orange-500 to-blue-700',
      ring: 'ring-orange-200 dark:ring-orange-900',
      label: 'ISRO',
      svg: (
        <svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current" strokeWidth={1.8}>
          <path d="M12 3c3 3 4 7 4 11l-4 3-4-3c0-4 1-8 4-11z" />
          <path d="M8 14l-3 3h3M16 14l3 3h-3M12 17v4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ),
    };
  }
  // DRDO (Navy radar / aerospace)
  if (s.includes('drdo')) {
    return {
      bg: 'from-slate-800 to-blue-800',
      ring: 'ring-slate-300 dark:ring-slate-700',
      label: 'DRDO',
      svg: (
        <svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current" strokeWidth={1.8}>
          <circle cx="12" cy="12" r="8" />
          <circle cx="12" cy="12" r="4" />
          <path d="M12 12l5.5-5.5" strokeLinecap="round" />
        </svg>
      ),
    };
  }
  // UPSC (Maroon & Gold Ashoka pillar)
  if (s.includes('upsc') || s.includes('ias') || s.includes('ese')) {
    return {
      bg: 'from-amber-700 to-rose-800',
      ring: 'ring-amber-200 dark:ring-amber-900',
      label: s.includes('ese') ? 'ESE' : 'UPSC',
      svg: (
        <svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current" strokeWidth={1.8}>
          <path d="M4 20h16M6 20V10M10 20V10M14 20V10M18 20V10M3 10l9-6 9 6H3z" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ),
    };
  }
  // Banking (IBPS / SBI)
  if (s.includes('ibps') || s.includes('sbi') || s.includes('bank')) {
    return {
      bg: 'from-emerald-600 to-teal-700',
      ring: 'ring-emerald-200 dark:ring-emerald-900',
      label: s.includes('sbi') ? 'SBI' : 'BANK',
      svg: (
        <svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current" strokeWidth={1.8}>
          <path d="M7 5h10M7 9h10M13 5c2.2 0 3.5 1.2 3.5 3s-1.3 3-3.5 3H8l6 8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ),
    };
  }
  // Teaching (CTET)
  if (s.includes('ctet') || s.includes('teach')) {
    return {
      bg: 'from-teal-600 to-cyan-700',
      ring: 'ring-teal-200 dark:ring-teal-900',
      label: 'CTET',
      svg: (
        <svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current" strokeWidth={1.8}>
          <path d="M2 9l10-5 10 5-10 5L2 9z" strokeLinejoin="round" />
          <path d="M6 11v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5" strokeLinecap="round" />
        </svg>
      ),
    };
  }
  // Defence (NDA / CDS / AFCAT)
  if (s.includes('nda') || s.includes('defen') || s.includes('cds')) {
    return {
      bg: 'from-lime-700 to-emerald-800',
      ring: 'ring-lime-200 dark:ring-lime-900',
      label: 'NDA',
      svg: (
        <svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current" strokeWidth={1.8}>
          <path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.2l5.9-.9L12 3z" strokeLinejoin="round" />
        </svg>
      ),
    };
  }
  // Police
  if (s.includes('police') || s.includes('upp')) {
    return {
      bg: 'from-amber-600 to-slate-800',
      ring: 'ring-amber-200 dark:ring-amber-900',
      label: 'POL',
      svg: (
        <svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current" strokeWidth={1.8}>
          <path d="M12 3l7 3v6c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6l7-3z" />
          <path d="M12 8l1.2 2.4 2.6.4-1.9 1.8.4 2.6-2.3-1.2-2.3 1.2.4-2.6-1.9-1.8 2.6-.4L12 8z" />
        </svg>
      ),
    };
  }
  // PSU (BHEL / BEL / ONGC / NTPC / NHPC / IOCL)
  if (s.includes('psu') || s.includes('bhel') || s.includes('bel') || s.includes('ongc') || s.includes('nhpc') || s.includes('iocl')) {
    return {
      bg: 'from-amber-500 to-orange-700',
      ring: 'ring-amber-200 dark:ring-amber-900',
      label: 'PSU',
      svg: (
        <svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current" strokeWidth={1.8}>
          <path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" strokeLinejoin="round" />
        </svg>
      ),
    };
  }
  // Engineering / State JE / AE
  if (s.includes('je') || s.includes('ae') || s.includes('eng') || s.includes('tech')) {
    return {
      bg: 'from-sky-600 to-indigo-700',
      ring: 'ring-sky-200 dark:ring-sky-900',
      label: 'ENGG',
      svg: (
        <svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current" strokeWidth={1.8}>
          <circle cx="12" cy="12" r="3" />
          <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" strokeLinecap="round" />
        </svg>
      ),
    };
  }
  // State PSC
  return {
    bg: 'from-purple-600 to-indigo-700',
    ring: 'ring-purple-200 dark:ring-purple-900',
    label: 'GOVT',
    svg: (
      <svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current" strokeWidth={1.8}>
        <path d="M4 20h16M5 20v-9l7-5 7 5v9M9 20v-4h6v4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  };
}

export default function ExamIcon({
  name,
  slug,
  shortName,
  categorySlug,
  logoUrl,
  size = 'md',
}: ExamIconProps) {
  if (logoUrl && /^https?:\/\//i.test(logoUrl)) {
    return (
      <img
        src={logoUrl}
        alt={`${name} logo`}
        loading="lazy"
        className={`${SIZE_MAP[size].split(' ').slice(0, 2).join(' ')} rounded-2xl border border-slate-200 bg-white object-contain p-1 shadow-sm dark:border-slate-700`}
      />
    );
  }

  const st = getStyle(slug, shortName || name, categorySlug);
  return (
    <div
      aria-hidden="true"
      className={`flex shrink-0 flex-col items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-sm ring-2 ${st.bg} ${st.ring} ${SIZE_MAP[size]}`}
    >
      {st.svg}
    </div>
  );
}
