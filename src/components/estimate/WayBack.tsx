import { COPY_KEY, PLAIN } from "./print";

/**
 * While the copy prints, its address reads /e (print.ts). Whoever reloads just then, or comes back to
 * it, lands here: this takes him to his copy before anything is drawn. The path is in the state of this
 * one entry of the tab's history, nowhere else.
 */
const SCRIPT = `(function () {
  var path = history.state && history.state[${JSON.stringify(COPY_KEY)}];
  if (location.pathname !== ${JSON.stringify(PLAIN)} || typeof path !== "string" || !/^\\/e\\/[\\w-]{43}\\/copy$/.test(path)) return;
  document.documentElement.hidden = true;
  location.replace(path);
})()`;

export function WayBack({ nonce }: { nonce?: string }) {
  // The browser takes the nonce away from the page once it has read it.
  return <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: SCRIPT }} />;
}
