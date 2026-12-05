import { NextResponse, type NextRequest } from 'next/server';

// Fast edge check: app pages require a session cookie. Real validation happens server-side
// (getCurrentUser) in the app layout and every API route.
const PUBLIC = ['/', '/login', '/signup', '/forgot-password', '/reset-password', '/privacy', '/terms', '/cookies', '/refunds', '/accessibility', '/support', '/delete-account', '/consumer-health-data', '/licenses'];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (PUBLIC.includes(pathname) || pathname.startsWith('/api') || pathname.startsWith('/_next') || pathname.includes('.')) return NextResponse.next();
  if (!req.cookies.get('fw_session')) {
    const url = req.nextUrl.clone();
    url.pathname = '/login';
    url.search = `?next=${encodeURIComponent(pathname)}`;
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'] };
