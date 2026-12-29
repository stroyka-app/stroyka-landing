/** Shown while printing in place of the client's private address. Nothing of ours is there. */
const PLAIN = "/e";
/**
 * Safari takes a moment to notice that the address has changed: printing at once, more than half of the
 * papers on an iPhone still had the old one, after 0.4 seconds none of twelve (simulator, iOS 26.4).
 */
const NOTICED_MS = 500;
/** A print that never begins (Safari may ask him first, and he may say no) must not cost him his address. */
const GIVE_UP_MS = 3000;

/** The browser's own replaceState: Next's one would tell the router that the page has changed. */
const show = (address: string) => History.prototype.replaceState.call(window.history, window.history.state, "", address);

/**
 * Browsers print the address of the page at the foot of the paper, and whoever has this one could open
 * the estimate. So it is changed for the time of printing. Safari on the iPhone takes the address before
 * "beforeprint", so print() has to change it itself; the event is for a print from the browser's own
 * menu, where others still notice (the iPhone does not). "afterprint" comes with a cancelled print too.
 */
export function privatePrint() {
  const address = window.location.href;
  let timer = 0;
  const hide = () => show(PLAIN);
  const restore = () => {
    window.clearTimeout(timer);
    show(address);
  };
  window.addEventListener("beforeprint", hide);
  window.addEventListener("afterprint", restore);
  return {
    print: () => {
      window.clearTimeout(timer);
      hide();
      timer = window.setTimeout(() => {
        timer = window.setTimeout(restore, GIVE_UP_MS);
        window.print();
      }, NOTICED_MS);
    },
    stop: () => {
      restore();
      window.removeEventListener("beforeprint", hide);
      window.removeEventListener("afterprint", restore);
    },
  };
}
