import NextAuth from 'next-auth';
import { NextResponse } from 'next/server';
import { authConfig } from './auth.config';

const { auth } = NextAuth(authConfig);

const PROTECTED_PREFIXES = [
  '/dashboard',
  '/finance',
  '/calculator',
  '/production',
  '/warehouse',
  '/projects',
  '/jobs',
  '/spools',
  '/ams',
  '/supplies',
  '/partners',
  '/deliveries',
  '/settings',
  '/s/',
  '/p/',
];

export const DEMO_COOKIE_NAME = 'layercost_demo';

export const proxy = auth((req) => {
  const { pathname, search } = req.nextUrl;
  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) =>
      pathname === prefix || pathname.startsWith(`${prefix}/`) || pathname.startsWith(prefix),
  );

  if (!isProtected) {
    return NextResponse.next();
  }

  const isDemo = req.cookies.get(DEMO_COOKIE_NAME)?.value === '1';
  if (req.auth?.user || isDemo) {
    return NextResponse.next();
  }

  const loginUrl = new URL('/login', req.nextUrl.origin);
  loginUrl.searchParams.set('callbackUrl', `${pathname}${search}`);
  return NextResponse.redirect(loginUrl);
});

export default proxy;

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/finance/:path*',
    '/calculator/:path*',
    '/production/:path*',
    '/warehouse/:path*',
    '/projects/:path*',
    '/jobs/:path*',
    '/spools/:path*',
    '/ams/:path*',
    '/supplies/:path*',
    '/partners/:path*',
    '/deliveries/:path*',
    '/settings/:path*',
    '/s/:path*',
    '/p/:path*',
  ],
};
