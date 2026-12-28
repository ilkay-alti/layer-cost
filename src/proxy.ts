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
  '/catalog',
  '/settings',
  '/s/',
  '/p/',
];

const AUTH_ONLY_GUEST_PATHS = new Set([
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
]);

export const proxy = auth((req) => {
  const { pathname, search } = req.nextUrl;

  if (AUTH_ONLY_GUEST_PATHS.has(pathname) && req.auth?.user) {
    return NextResponse.redirect(new URL('/dashboard', req.nextUrl.origin));
  }

  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) =>
      pathname === prefix || pathname.startsWith(`${prefix}/`) || pathname.startsWith(prefix),
  );

  if (!isProtected) {
    return NextResponse.next();
  }

  if (req.auth?.user) {
    return NextResponse.next();
  }

  const loginUrl = new URL('/login', req.nextUrl.origin);
  loginUrl.searchParams.set('callbackUrl', `${pathname}${search}`);
  return NextResponse.redirect(loginUrl);
});

export default proxy;

export const config = {
  matcher: [
    '/login',
    '/register',
    '/forgot-password',
    '/reset-password',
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
    '/catalog/:path*',
    '/settings/:path*',
    '/s/:path*',
    '/p/:path*',
  ],
};
