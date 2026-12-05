/**
 * Two builds share this config:
 * - Website (default): server pages, API routes and middleware, deployed to Vercel.
 * - Phone app (NEXT_PUBLIC_NATIVE=1, built by scripts/build-native.mjs from a copy of the project
 *   without API routes, middleware or the service worker): every screen is exported as a static
 *   file and bundled inside the iOS/Android app; the app calls the website's API over HTTPS.
 */
const NATIVE = process.env.NEXT_PUBLIC_NATIVE === '1';

// Everything the website loads comes from its own origin (fonts are self-hosted by next/font; photos are data:/blob: URLs).
const CSP = [
  "default-src 'self'", "script-src 'self' 'unsafe-inline'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:",
  "font-src 'self'", "connect-src 'self'", "media-src 'self' blob:", "worker-src 'self'", "manifest-src 'self'",
  "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'",
].join('; ');

/** @type {import('next').NextConfig} */
const nextConfig = NATIVE
  ? {
      reactStrictMode: true,
      output: 'export',
      images: { unoptimized: true },
      eslint: { ignoreDuringBuilds: true },
      serverExternalPackages: ['@prisma/client', 'bcryptjs', 'nodemailer'],
    }
  : {
      reactStrictMode: true,
      poweredByHeader: false,
      // Type-checking runs in the build; no ESLint config is set up yet.
      eslint: { ignoreDuringBuilds: true },
      serverExternalPackages: ['@prisma/client', 'bcryptjs', 'nodemailer'],
      experimental: {
        serverActions: { bodySizeLimit: '8mb' },
      },
      async headers() {
        return [
          {
            source: '/(.*)',
            headers: [
              { key: 'X-Content-Type-Options', value: 'nosniff' },
              { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
              { key: 'X-Frame-Options', value: 'DENY' },
              // Camera is needed for the food scanner and barcode reader (same origin only).
              { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=()' },
              // Report-only for now: the browser logs violations but blocks nothing. Next.js inline scripts and
              // styles need 'unsafe-inline'. Switch to Content-Security-Policy after checking the live site's console.
              { key: 'Content-Security-Policy-Report-Only', value: CSP },
            ],
          },
        ];
      },
    };

export default nextConfig;
