/** Less than this is Safari's own bar coming or going, not a keyboard. */
const KEYBOARD = 120;

export interface Keyboard {
  open: boolean;
  /** How much of the page it covers, in the page's own pixels. */
  covered: number;
  /** How far what is seen has moved down the page. */
  top: number;
  zoomed: boolean;
}

/**
 * The phone's own keyboard. It lies over the page, and only what is seen of the page tells of it.
 * Zoomed in with two fingers less is seen too, but that is not a keyboard. Where a browser cannot tell,
 * there is none.
 */
export function keyboard(): Keyboard {
  const seen = window.visualViewport;
  if (!seen) return { open: false, covered: 0, top: 0, zoomed: false };
  const covered = document.documentElement.clientHeight - seen.height * seen.scale;
  return { open: covered > KEYBOARD, covered, top: Math.max(0, seen.offsetTop), zoomed: seen.scale >= 1.05 };
}

/** Tells now, and at most once a frame when what is seen changes. Returns how to stop. */
export function watchKeyboard(tell: (now: Keyboard) => void): () => void {
  let frame = 0;
  const now = () => {
    frame = 0;
    tell(keyboard());
  };
  const soon = () => {
    if (!frame) frame = requestAnimationFrame(now);
  };
  const seen = window.visualViewport;
  now();
  seen?.addEventListener("resize", soon);
  seen?.addEventListener("scroll", soon);
  return () => {
    cancelAnimationFrame(frame);
    seen?.removeEventListener("resize", soon);
    seen?.removeEventListener("scroll", soon);
  };
}
