"use client";

import { useEffect } from "react";

/** The header is still behind the clock. */
const CLOCK = 60;
/** The morning's colours have left the top of the page. */
const MORNING_ENDS = 260;

/**
 * Safari on the iPhone (26) paints round the clock in the colour of body, and behind its own bar, once
 * something of ours is fixed there, in the colour of the strip below; both in one flat tone. So they
 * follow what stands at each edge of the page (css/sky.css). What is known of Safari here:
 * tasks/lessons.md, 2026-07-31 and 2026-09-24. The strip has to come and go with display, or Safari
 * keeps the old tone. `dim`: a panel is open over the page.
 */
export function Edges({ evening, dim }: { evening: boolean; dim: boolean }) {
  useEffect(() => {
    if (!dim) return;
    const { dataset } = document.documentElement;
    dataset.dim = "";
    return () => {
      delete dataset.dim;
    };
  }, [dim]);
  useEffect(() => {
    const { dataset } = document.documentElement;
    let frame = 0;
    const look = () => {
      frame = 0;
      // While the approved page opens it lies over the old one (Moment.tsx).
      const header = document.querySelector(".moment .hero") ?? document.querySelector(".page .hero");
      const ends = header?.getBoundingClientRect().bottom ?? 0;
      const top = evening ? ends > CLOCK : window.scrollY < MORNING_ENDS;
      dataset.top = top ? (evening ? "evening" : "morning") : "bone";
      dataset.bottom = evening && ends > window.innerHeight - 4 ? "evening" : "bone";
    };
    const soon = () => {
      if (!frame) frame = requestAnimationFrame(look);
    };
    look();
    window.addEventListener("scroll", soon, { passive: true });
    window.addEventListener("resize", soon, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", soon);
      window.removeEventListener("resize", soon);
    };
  }, [evening]);
  return <div className="edge" aria-hidden="true" />;
}
