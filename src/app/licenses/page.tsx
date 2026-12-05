import { LegalShell, S } from '@/components/legal';

export const metadata = { title: 'Open-source licences' };

// Licences checked against each package's package.json on 2026-12-04. Update when dependencies change.
const PACKAGES: { name: string; license: string; url: string }[] = [
  { name: 'Next.js', license: 'MIT', url: 'https://github.com/vercel/next.js' },
  { name: 'React, React DOM, react-is', license: 'MIT', url: 'https://github.com/facebook/react' },
  { name: 'Capacitor (core, Android, iOS, App, Filesystem, Keyboard, Local Notifications, Share, Splash Screen)', license: 'MIT', url: 'https://github.com/ionic-team/capacitor' },
  { name: 'Prisma Client', license: 'Apache-2.0', url: 'https://github.com/prisma/prisma' },
  { name: 'Anthropic TypeScript SDK', license: 'Apache-2.0', url: 'https://github.com/anthropics/anthropic-sdk-typescript' },
  { name: 'Recharts', license: 'MIT', url: 'https://github.com/recharts/recharts' },
  { name: 'Zod', license: 'MIT', url: 'https://github.com/colinhacks/zod' },
  { name: 'clsx', license: 'MIT', url: 'https://github.com/lukeed/clsx' },
  { name: 'Lucide icons', license: 'ISC', url: 'https://github.com/lucide-icons/lucide' },
  { name: 'bcrypt.js', license: 'BSD-3-Clause', url: 'https://github.com/dcodeIO/bcrypt.js' },
  { name: 'Nodemailer', license: 'MIT-0', url: 'https://github.com/nodemailer/nodemailer' },
  { name: 'AndroidX libraries (Android app)', license: 'Apache-2.0', url: 'https://developer.android.com/jetpack/androidx' },
  { name: 'Inter typeface', license: 'SIL Open Font License 1.1', url: 'https://github.com/rsms/inter' },
];

export default function Licenses() {
  return (
    <LegalShell title="Open-source licences" intro={<p>FuelWell is built with open-source software and open data. Thank you to everyone who makes them.</p>}>
      <S title="Open Food Facts">
        <p>Barcode product data comes from <a href="https://world.openfoodfacts.org" target="_blank" rel="noopener noreferrer">Open Food Facts</a>, made available under the <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener noreferrer">Open Database License (ODbL)</a>. Individual product contents are under the Database Contents License. Data may be incomplete or wrong; check the label.</p>
      </S>
      <S title="Software">
        <ul>
          {PACKAGES.map((p) => <li key={p.name}><a href={p.url} target="_blank" rel="noopener noreferrer">{p.name}</a> — {p.license}</li>)}
        </ul>
        <p>Full licence texts: <a href="https://opensource.org/license/mit" target="_blank" rel="noopener noreferrer">MIT</a>, <a href="https://www.apache.org/licenses/LICENSE-2.0" target="_blank" rel="noopener noreferrer">Apache 2.0</a>, <a href="https://opensource.org/license/bsd-3-clause" target="_blank" rel="noopener noreferrer">BSD 3-Clause</a>, <a href="https://opensource.org/license/isc-license-txt" target="_blank" rel="noopener noreferrer">ISC</a>, <a href="https://opensource.org/license/mit-0" target="_blank" rel="noopener noreferrer">MIT-0</a>, <a href="https://openfontlicense.org" target="_blank" rel="noopener noreferrer">SIL OFL 1.1</a>. Copyright belongs to each project’s authors.</p>
      </S>
    </LegalShell>
  );
}
