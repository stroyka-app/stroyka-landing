/** Shown while printing in place of the client's private address. Nothing of ours is there. */
export const PLAIN = "/e";
/** Under this name the entry of the tab's history keeps the copy's path meanwhile (WayBack.tsx). */
export const COPY_KEY = "estimateCopy";
/**
 * Safari takes a moment to notice that the address has changed: printing at once, more than half of the
 * papers on an iPhone still had the old one, after 0.4 seconds none of twelve (simulator, iOS 26.4).
 */
const NOTICED_MS = 500;
/**
 * Without "afterprint" the address returns after this time. Long, for the paper may be made late: Safari
 * may ask him first, and a preview may stay open while he looks for another paper size.
 */
const GIVE_UP_MS = 60_000;

/** The browser's own replaceState: Next's one would tell the router that the page has changed. */
const show = (address: string, state: unknown) => History.prototype.replaceState.call(window.history, state, "", address);

/**
 * Browsers print the address of the page at the foot of the paper, and whoever has this one could open
 * the estimate. So it is changed for the time of printing. Safari on the iPhone takes the address before
 * "beforeprint", so print() has to change it itself; the event is for a print from the browser's own
 * menu, where others still notice (the iPhone does not). "afterprint" comes with a cancelled print too;
 * should it not come, the address returns after a time, and from the menu already with the focus. Not so
 * for our own button: Safari's question gives the focus back before it prints.
 */
export function privatePrint() {
  let real: { address: string; state: unknown } | null = null;
  let fromMenu = false;
  let timer = 0;
  const hide = () => {
    if (real) return;
    const { href, pathname } = window.location;
    const state: unknown = window.history.state;
    real = { address: href, state };
    show(PLAIN, { ...(state as object | null), [COPY_KEY]: pathname });
  };
  const restore = () => {
    window.clearTimeout(timer);
    if (real) show(real.address, real.state);
    real = null;
    fromMenu = false;
  };
  const before = () => {
    if (real) return;
    hide();
    fromMenu = true;
    timer = window.setTimeout(restore, GIVE_UP_MS);
  };
  const focused = () => {
    if (fromMenu) restore();
  };
  const events = { beforeprint: before, afterprint: restore, focus: focused, pageshow: restore };
  Object.entries(events).forEach(([name, act]) => window.addEventListener(name, act));
  return {
    print: () => {
      window.clearTimeout(timer);
      fromMenu = false;
      hide();
      timer = window.setTimeout(() => {
        timer = window.setTimeout(restore, GIVE_UP_MS);
        window.print();
      }, NOTICED_MS);
    },
    stop: () => {
      restore();
      Object.entries(events).forEach(([name, act]) => window.removeEventListener(name, act));
    },
  };
}
