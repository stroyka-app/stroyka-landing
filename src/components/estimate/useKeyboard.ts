"use client";

import { useEffect, type RefObject } from "react";
import { watchKeyboard } from "./keyboard";

/**
 * Safari lays the keyboard over the page: a sheet at the bottom stays behind it, and what is seen of
 * the page moves up on its own. So while a keyboard is open the sheet hangs from the top of what is
 * seen (--seen-top) and gives its content the room the keyboard takes (--keys); css/panel.css. Its own
 * ground runs on behind the keyboard, and everything in it can be scrolled into sight.
 */
export function useKeyboard(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const panel = ref.current;
    if (!panel) return;
    let was = false;
    return watchKeyboard(({ open, covered, top, zoomed }) => {
      // Where he has moved to while zoomed in says nothing about the sheet: it stays as it was.
      if (open && !zoomed) {
        panel.style.setProperty("--seen-top", `${Math.round(top)}px`);
        // What Safari has moved up is no longer behind the keys.
        panel.style.setProperty("--keys", `${Math.max(0, Math.round(covered - top))}px`);
      }
      if (open === was) return;
      was = open;
      panel.classList.toggle("typing", open);
      if (open) document.activeElement?.closest(".field")?.scrollIntoView({ block: "center" });
    });
  }, [ref]);
}
