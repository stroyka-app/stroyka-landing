import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { routing } from "./i18n/routing";
import { createNonce, estimateCsp, estimateHeaders, REDIRECT_CSP } from "./lib/estimate/headers";
import { isEstimatePage, isEstimatePath, NOWHERE } from "./lib/estimate/path";
import { GEO_COOKIE } from "./lib/geo";

const intlMiddleware = createMiddleware(routing);

// Built from the filesystem in next.config.ts.
const PAGE_PATTERNS: string[][] = (
  JSON.parse(process.env.PAGE_PATHS ?? "[]") as string[]
).map((p) => p.split("/").filter(Boolean));
const LOCALES: readonly string[] = routing.locales;

function matches(pattern: string[], segments: string[]): boolean {
  for (let i = 0; i < pattern.length; i++) {
    if (pattern[i] === "**") return segments.length > i;
    if (i >= segments.length) return false;
    if (pattern[i] !== "*" && pattern[i] !== segments[i]) return false;
  }
  return pattern.length === segments.length;
}

/**
 * The locale-relative path when no page exists for it, else null.
 *
 * Misses land in [locale]/[...rest], which calls notFound(), but by then
 * [locale]/loading.tsx has streamed the shell with a 200, so unknown URLs
 * answered 200 with the 404 page (a soft 404). The status has to be decided
 * here, before rendering starts.
 */
function missingPage(pathname: string): { locale: string; rest: string[] } | null {
  if (PAGE_PATTERNS.length === 0) return null;
  const segments = pathname.split("/").filter(Boolean);
  const prefixed = segments.length > 0 && LOCALES.includes(segments[0]);
  // /en/... is redirected to the unprefixed URL by next-intl; judge it there.
  if (prefixed && segments[0] === routing.defaultLocale) return null;
  const locale = prefixed ? segments[0] : routing.defaultLocale;
  const rest = prefixed ? segments.slice(1) : segments;
  if (PAGE_PATTERNS.some((p) => matches(p, rest))) return null;
  return { locale, rest };
}

/**
 * A client's estimate, /e/<code>. No language redirect, no cookie, its own headers, and a nonce per
 * request: Next reads it from the request's policy and puts it on its scripts. Any other address
 * under /e, or behind a language, gets the same "not available" page as an unknown code.
 */
function estimate(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;
  const nonce = createNonce();
  const csp = estimateCsp(nonce, process.env.NODE_ENV === "development");
  const send = (response: NextResponse, policy = csp) => {
    Object.entries(estimateHeaders(policy)).forEach(([k, v]) => response.headers.set(k, v));
    return response;
  };
  if (pathname.endsWith("/")) {
    const url = new URL(request.url);
    url.pathname = pathname.replace(/\/+$/, "");
    return send(NextResponse.redirect(url, 308), REDIRECT_CSP);
  }
  // Opening does nothing, and there is nothing to post here: answers go to /api/e.
  if (request.method !== "GET" && request.method !== "HEAD") {
    return send(new NextResponse(null, { status: 405, headers: { Allow: "GET, HEAD" } }));
  }
  const headers = new Headers(request.headers);
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", csp);
  return send(
    isEstimatePage(pathname)
      ? NextResponse.next({ request: { headers } })
      : NextResponse.rewrite(new URL(NOWHERE, request.url), { status: 404, request: { headers } })
  );
}

/**
 * next-intl's middleware, plus the visitor's country in a cookie.
 *
 * WHY A COOKIE AND NOT `headers()` IN THE LAYOUT: every page here is
 * statically generated (`generateStaticParams` + `setRequestLocale`), and
 * reading headers in a Server Component opts the whole tree into dynamic
 * rendering. That would trade the paint budget the /start page was built
 * around — the one an ad click is measured against — for a pixel decision.
 * Middleware already runs on every matched request, so this is free.
 *
 * The cookie holds a two-letter country code and nothing else. It is not an
 * identifier, it is not readable by any third party, and its only purpose is
 * to stop us setting someone else's cookies where that needs consent.
 */
export default function middleware(request: NextRequest) {
  if (isEstimatePath(request.nextUrl.pathname)) return estimate(request);
  const missing = missingPage(request.nextUrl.pathname);
  const response = missing
    ? NextResponse.rewrite(
        new URL(`/${missing.locale}/${missing.rest.join("/")}`, request.url),
        { status: 404 }
      )
    : intlMiddleware(request);
  const country = request.headers.get("x-vercel-ip-country") ?? "";
  response.cookies.set(GEO_COOKIE, country.toUpperCase().slice(0, 2), {
    httpOnly: false, // MetaPixel reads it in the browser
    sameSite: "lax",
    secure: true,
    path: "/",
    maxAge: 60 * 60 * 24, // a day; a visitor who moves country re-resolves
  });
  return response;
}

export const config = {
  // Match everything except api, next internals, and files with an extension.
  // Under /e a dot matters too: a mistyped code still needs that page's headers.
  matcher: [
    "/((?!api|_next|_vercel|.*\\..*).*)",
    "/([eE])/:path*",
    "/([eE][nN]|[eE][sS]|[rR][uU])/([eE])/:path*",
  ],
};
