// Headers of the client's page. Pure, so the unit test checks the very object the middleware sends.
// Model: stroyka-hq src/lib/security-headers.ts.

const NONCE = /^[A-Za-z0-9+/]+=*$/;

/** 128 random bits, base64. Web Crypto only: the middleware runs in the edge runtime. */
export function createNonce(): string {
  return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));
}

export function estimateCsp(nonce: string, dev = false): string {
  if (!NONCE.test(nonce)) throw new Error("invalid CSP nonce");
  return [
    "default-src 'self'",
    // React's development build needs eval.
    `script-src 'self' 'nonce-${nonce}'${dev ? " 'unsafe-eval'" : ""}`,
    // Style blocks need the nonce; style attributes do not, because motion writes the first frame
    // of each movement as one. A browser too old for style-src-attr shows the page without it.
    dev ? "style-src 'self' 'unsafe-inline'" : `style-src 'self' 'nonce-${nonce}'`,
    "style-src-attr 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

export function estimateHeaders(csp: string): Record<string, string> {
  return {
    "Content-Security-Policy": csp,
    "Cache-Control": "no-store",
    "Referrer-Policy": "no-referrer",
    "X-Robots-Tag": "noindex, nofollow",
    "X-Frame-Options": "DENY",
    "X-Content-Type-Options": "nosniff",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  };
}

/** A redirect has nothing to run or to load. */
export const REDIRECT_CSP = "default-src 'none'; frame-ancestors 'none'";
