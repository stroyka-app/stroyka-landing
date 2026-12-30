/**
 * The contractor looks at the client's page from the app: /e/<code>?look=1. A look counts as nobody's
 * visit, and nothing can be sent from it. It only takes abilities away, so it is no secret, and the
 * server's doors (/api/e and the edge function) know nothing of it.
 *
 * The mark leaves the address before anything is drawn (LookScript.tsx), so that a link copied from
 * there is the client's ordinary one: a client on a page without Approve is worse than a visit counted
 * by mistake. For the same reason no link of ours carries it but "Try again". This entry of the tab's
 * history remembers it, and nothing else does: a reload is still a look.
 */
export const LOOK_QUERY = "?look=1";
/** Under this name the entry of the tab's history keeps the mark. */
export const LOOK_KEY = "estimateLook";

/** What a page gets from Next for one name in the address. */
type Param = string | string[] | undefined;

export const isLook = (look: Param): boolean => [look].flat().includes("1");

/** Takes the mark out of the address and keeps it with this entry. The browser's own replaceState, as in print.ts. */
export function hideLook(): void {
  const { pathname } = window.location;
  History.prototype.replaceState.call(window.history, { ...(window.history.state as object | null), [LOOK_KEY]: true }, "", pathname);
}

/** In the browser: this page is a look, whether the address still says so or not. */
export function isLooking(): boolean {
  const state = window.history.state as Record<string, unknown> | null;
  return state?.[LOOK_KEY] === true || new URLSearchParams(window.location.search).getAll("look").includes("1");
}
