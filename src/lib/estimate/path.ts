// Which addresses belong to the client's page of an estimate, /e/<code>. Used by the middleware,
// next.config.ts and instrumentation-client.ts, so that all three mean the same addresses.

/**
 * For next.config.ts: every path except /e, /e/…, and the same behind a language. Nor a path that
 * ends with a slash: that one is only a redirect, and has never had headers.
 */
export const EXCEPT_ESTIMATES = "/((?!(?:(?:en|es|ru)/)?e(?:/|$))(?!.+/$).*)";
/** For next.config.ts: every path that ends with a slash, except those of an estimate. */
export const SLASH_AT_END = "/:path((?!(?:(?:en|es|ru)/)?e/).+)/";

/** 32 random bytes as base64url, as the database makes them. */
const CODE = /^[A-Za-z0-9_-]{43}$/;

export const isCode = (raw: unknown): raw is string => typeof raw === "string" && CODE.test(raw);

export function isEstimatePath(pathname: string): boolean {
  return /^\/(?:(?:en|es|ru)\/)?e(?:\/|$)/i.test(pathname);
}

/** True for the two pages there are: /e/<code> and /e/<code>/copy. */
export function isEstimatePage(pathname: string): boolean {
  const [, root, code, page, ...rest] = pathname.split("/");
  return root === "e" && isCode(code) && (page === undefined || page === "copy") && rest.length === 0;
}

/** Where every other address under /e goes: the page that says "not available". */
export const NOWHERE = "/e/-";
