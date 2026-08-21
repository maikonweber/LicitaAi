import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth/cookies";

const publicPaths = ["/", "/login", "/register", "/forgot-password", "/reset-password"];
const protectedPrefixes = [
  "/dashboard",
  "/licitacoes",
  "/alertas",
  "/chat",
  "/billing",
  "/configuracoes",
  "/analises",
];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSession = request.cookies.has(SESSION_COOKIE);
  const isHome = pathname === "/";
  const isPublic = publicPaths.some(
    (path) => path === pathname || (path !== "/" && pathname.startsWith(path)),
  );
  const isProtected = protectedPrefixes.some((path) => pathname.startsWith(path));

  if (isProtected && !hasSession) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("from", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (isPublic && !isHome && hasSession) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|manifest.webmanifest|llms.txt|\\.well-known|opengraph-image|twitter-image|icon|apple-icon|.*\\.(?:png|jpg|jpeg|gif|svg|ico|webp)$).*)",
  ],
};
