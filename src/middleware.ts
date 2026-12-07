import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  const session = request.cookies.get('quiz_session');
  
  // Protected routes
  const protectedPaths = ['/quiz', '/leaderboard', '/admin', '/team-progress'];
  const isProtected = protectedPaths.some(path => request.nextUrl.pathname.startsWith(path));
  
  if (isProtected && !session) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('redirect', request.nextUrl.pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Admin routes need admin check - but we handle that in the page component
  // since we need to verify the JWT server-side

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/quiz/:path*',
    '/leaderboard',
    '/admin',
    '/team-progress',
  ],
};
