import { LOOK_KEY, LOOK_QUERY } from "@/lib/estimate/look";

/**
 * A look that is loaded again (a reload, or Back): the address no longer says that it is one, so the
 * server would send the client's page with everything on it. This asks for the look before anything
 * is drawn. The client never has the mark in his history.
 */
const SCRIPT = `(function () {
  if (!history.state || history.state[${JSON.stringify(LOOK_KEY)}] !== true || location.search || !/^\\/e\\/[\\w-]{43}$/.test(location.pathname)) return;
  document.documentElement.hidden = true;
  location.replace(location.pathname + ${JSON.stringify(LOOK_QUERY)});
})()`;

export function StillLooking({ nonce }: { nonce?: string }) {
  // The browser takes the nonce away from the page once it has read it.
  return <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: SCRIPT }} />;
}
