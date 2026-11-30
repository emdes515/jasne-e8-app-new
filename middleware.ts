import { NextResponse, type NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname.replace(/\/+$/, '') || '/';

  if (/^\/app(?:\/|$)/.test(pathname)) {
    return NextResponse.redirect(new URL('/', request.url), {
      status: 307,
      headers: { 'Cache-Control': 'no-store' },
    });
  }

  if (request.nextUrl.pathname !== pathname) {
    const canonicalUrl = request.nextUrl.clone();
    canonicalUrl.pathname = pathname;
    return NextResponse.redirect(canonicalUrl, 308);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static/|_next/webpack-hmr$).*)'],
};
