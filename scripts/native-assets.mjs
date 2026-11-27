// Draws FuelWell's app icons, splash screens and Android notification icon for the native
// projects from the logo (replaces Capacitor's placeholder images). Re-run after `cap add` or a
// logo change:  node scripts/native-assets.mjs
import { createRequire } from 'node:module';
import { existsSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const sharp = createRequire(import.meta.url)('sharp');

const INK = '#0a0a0a';
const LEAF = '<path d="M10 22.5c0-7.2 4.9-12.2 12.5-12.5-.2 7.7-5.2 12.6-12.5 12.5Z" fill="#fff"/><path d="M10.5 22c3-3.2 5.6-5.4 9-7.4" stroke="#0a0a0a" stroke-width="1.6" stroke-linecap="round" fill="none"/>';
const leaf = (scale) => `<g transform="translate(16 16) scale(${scale}) translate(-16.25 -16.25)">${LEAF}</g>`;
const svg = (body, bg) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">${bg ? `<rect width="32" height="32" fill="${bg}"/>` : ''}${body}</svg>`;
const ROUNDED = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="9" fill="${INK}"/>${LEAF}</svg>`;
const png = (s, size) => sharp(Buffer.from(s), { density: 1200 }).resize(size, size).png();

async function splash(file, w, h) {
  const logo = Math.round(Math.min(w, h) * 0.28);
  const icon = await png(ROUNDED, logo).toBuffer();
  await sharp({ create: { width: w, height: h, channels: 3, background: '#ffffff' } })
    .composite([{ input: icon, gravity: 'center' }]).png().toFile(file);
}

// Android launcher icons (legacy + adaptive) and splash images.
const RES = 'android/app/src/main/res';
if (existsSync(RES)) {
  const dens = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
  for (const [d, k] of Object.entries(dens)) {
    const dir = join(RES, `mipmap-${d}`);
    await png(svg(leaf(0.95), INK), 48 * k).toFile(join(dir, 'ic_launcher.png'));
    await png(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="16" fill="${INK}"/>${leaf(0.85)}</svg>`, 48 * k).toFile(join(dir, 'ic_launcher_round.png'));
    await png(svg(leaf(0.62)), 108 * k).toFile(join(dir, 'ic_launcher_foreground.png')); // inside the 66/108 safe zone
  }
  writeFileSync(join(RES, 'values/ic_launcher_background.xml'), `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${INK.toUpperCase()}</color>\n</resources>\n`);
  for (const dir of readdirSync(RES).filter((n) => n.startsWith('drawable'))) {
    const f = join(RES, dir, 'splash.png');
    if (!existsSync(f)) continue;
    const { width, height } = await sharp(f).metadata();
    await splash(f, width, height);
  }
  // Monochrome status-bar icon for reminders (Android tints it).
  writeFileSync(join(RES, 'drawable/ic_stat_fuelwell.xml'), `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="24dp" android:height="24dp" android:viewportWidth="32" android:viewportHeight="32">
    <path android:fillColor="#FFFFFFFF" android:pathData="M10 22.5c0-7.2 4.9-12.2 12.5-12.5-0.2 7.7-5.2 12.6-12.5 12.5Z"/>
</vector>
`);
  console.log('Android icons, splash and notification icon written.');
}

// iOS app icon (1024, no transparency) and splash images.
const XC = 'ios/App/App/Assets.xcassets';
if (existsSync(XC)) {
  await png(svg(leaf(0.95), INK), 1024).flatten({ background: INK }).toFile(join(XC, 'AppIcon.appiconset/AppIcon-512@2x.png'));
  const sp = join(XC, 'Splash.imageset');
  for (const f of readdirSync(sp).filter((n) => n.endsWith('.png'))) {
    const { width, height } = await sharp(join(sp, f)).metadata();
    await splash(join(sp, f), width, height);
  }
  console.log('iOS app icon and splash written.');
}
