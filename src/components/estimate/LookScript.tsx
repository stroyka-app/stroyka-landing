import { LOOK_KEY, LOOK_QUERY } from "@/lib/estimate/look";

/**
 * Before anything is drawn, and without waiting for the page's own scripts:
 * - ?look=1 leaves the address, and this entry of the tab's history keeps the mark instead;
 * - a look that is loaded again (a reload, or Back) has only that mark, so the server sent the client's
 *   page with everything on it: this asks for the look. The client never has the mark in his history.
 */
const SCRIPT = `(function () {
  var path = location.pathname, key = ${JSON.stringify(LOOK_KEY)};
  if (!/^\\/e\\/[\\w-]{43}$/.test(path)) return;
  if (/[?&]look=1(&|$)/.test(location.search)) {
    var state = Object.assign({}, history.state);
    state[key] = true;
    history.replaceState(state, "", path);
  } else if (!location.search && history.state && history.state[key] === true) {
    document.documentElement.hidden = true;
    location.replace(path + ${JSON.stringify(LOOK_QUERY)});
  }
})()`;

export function LookScript({ nonce }: { nonce?: string }) {
  // The browser takes the nonce away from the page once it has read it.
  return <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: SCRIPT }} />;
}
