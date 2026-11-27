// Builds the screens for the iOS/Android apps and copies them into the native projects.
//   node scripts/build-native.mjs            (build + `cap sync`)
//   node scripts/build-native.mjs --no-sync  (build only)
// Output: out/ (static files, no server code). The app talks to NATIVE_API_BASE over HTTPS.
// Release builds must set NEXT_PUBLIC_LEGAL_NAME and NEXT_PUBLIC_CONTACT_EMAIL (same values as
// the website) so the bundled privacy policy and terms name the operator and a contact address.
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';

const API = process.env.NATIVE_API_BASE || 'https://fuelwell-lilac.vercel.app';
if (!/^https:\/\/[^/]+$/.test(API)) throw new Error(`NATIVE_API_BASE must be an https origin without a path, got "${API}"`);
const release = process.argv.includes('--release');
const missing = ['NEXT_PUBLIC_LEGAL_NAME', 'NEXT_PUBLIC_CONTACT_EMAIL'].filter((k) => !process.env[k]);
if (missing.length) {
  const msg = `Missing ${missing.join(', ')}: the bundled legal pages will show placeholder operator details.`;
  if (release) throw new Error(msg);
  console.warn(`\n⚠ ${msg} Fine for a test build, not for the stores.\n`);
}

const env = { ...process.env, NEXT_PUBLIC_NATIVE: '1', NEXT_PUBLIC_API_BASE: API, NEXT_TELEMETRY_DISABLED: '1' };
const run = (args, cwd = '.') => {
  const r = spawnSync(process.execPath, args, { stdio: 'inherit', env, cwd });
  if (r.status !== 0) process.exit(r.status ?? 1);
};

// Build from a copy of the project without server-only files, so the website stays untouched
// and no server code can end up in the app.
const STAGE = '.native';
const SKIP = new Set(['src/app/api', 'src/middleware.ts', 'src/app/manifest.ts', 'public/sw.js', 'public/offline.html']);
rmSync(STAGE, { recursive: true, force: true });
rmSync('out', { recursive: true, force: true });
mkdirSync(STAGE);
for (const p of ['src', 'public', 'next.config.mjs', 'tsconfig.json', 'tailwind.config.ts', 'postcss.config.mjs', 'package.json']) {
  cpSync(p, join(STAGE, p), { recursive: true, filter: (from) => !SKIP.has(relative('.', from).split(sep).join('/')) });
}
run([resolve('node_modules/next/dist/bin/next'), 'build'], STAGE);
cpSync(join(STAGE, 'out'), 'out', { recursive: true });

// Safety checks on the bundle: no API routes, no server secrets.
const files = [];
const walk = (d) => readdirSync(d).forEach((f) => { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : files.push(p); });
walk('out');
if (files.some((f) => /[\/]api[\/]/.test(f))) throw new Error('out/ contains API files — the server must not be bundled.');
const secrets = /ANTHROPIC_API_KEY|sk-ant-|DATABASE_URL|POSTGRES_|APP_SECRET|RESEND_API_KEY|SMTP_PASS|FITBIT_CLIENT_SECRET/;
const leaked = files.filter((f) => /\.(js|html|txt|json)$/.test(f) && secrets.test(readFileSync(f, 'utf8')));
if (leaked.length) throw new Error(`Possible secrets in: ${leaked.join(', ')}`);
if (!existsSync('out/index.html')) throw new Error('out/index.html is missing');
console.log(`\nApp screens built: ${files.length} files in out/ (API: ${API}).`);

if (!process.argv.includes('--no-sync')) run(['node_modules/@capacitor/cli/bin/capacitor', 'sync']);
