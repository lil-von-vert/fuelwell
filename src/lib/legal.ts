// Business details shown on the legal pages. Set these in the hosting environment (Vercel → Settings → Environment Variables).
export const LEGAL = {
  operator: process.env.NEXT_PUBLIC_LEGAL_NAME || 'FuelWell',
  email: process.env.NEXT_PUBLIC_CONTACT_EMAIL || null,
  country: process.env.NEXT_PUBLIC_LEGAL_COUNTRY || null,
  updated: '4 December 2026',
};

export const LEGAL_LINKS = [
  { href: '/terms', label: 'Terms' },
  { href: '/privacy', label: 'Privacy' },
  { href: '/consumer-health-data', label: 'Consumer health data' },
  { href: '/cookies', label: 'Cookies' },
  { href: '/refunds', label: 'Refunds' },
  { href: '/accessibility', label: 'Accessibility' },
  { href: '/support', label: 'Contact & support' },
];
