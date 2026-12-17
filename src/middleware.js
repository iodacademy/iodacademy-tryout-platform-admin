import { NextResponse } from 'next/server';

export function middleware(request) {
  const { pathname } = request.nextUrl;

  // Root redirect
  if (pathname === '/') {
    return NextResponse.redirect(new URL('/admin/login', request.url));
  }

  // Redirect /admin (root of admin) to /admin/login
  if (pathname === '/admin') {
    return NextResponse.redirect(new URL('/admin/login', request.url));
  }

  const session = request.cookies.get('session');

  // Protect /api/admin routes at middleware layer (full cryptographic check runs in route handlers)
  if (pathname.startsWith('/api/admin')) {
    if (!session?.value) {
      return NextResponse.json(
        { error: 'Unauthorized: Sesi login diperlukan' },
        { status: 401 }
      );
    }
    return NextResponse.next();
  }

  // Protect /admin routes (except login)
  if (pathname.startsWith('/admin') && pathname !== '/admin/login') {
    if (!session) {
      return NextResponse.redirect(new URL('/admin/login', request.url));
    }
  }

  // Allow login page to be accessed, but redirect if already logged in
  if (pathname === '/admin/login') {
    if (session) {
      return NextResponse.redirect(new URL('/admin/dashboard', request.url));
    }
    return NextResponse.next();
  }
  
  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api/auth, api/dev, api/proxy-image (handled by their own guards)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    '/((?!api/auth|api/dev|api/proxy-image|_next/static|_next/image|favicon.ico).*)',
  ],
};
