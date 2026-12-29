"use client";

import { useEffect, useRef } from "react";
import { useCalm } from "./motion";

const NAME = "STROYKA";
/** As in the website's footer (SiteFooter.tsx): thin letters that swell near the cursor. */
// "opsz" 14 as there: left to itself the font makes letters this large much thinner.
const THIN = 220;
const FULL = 1000;
const NEAR = 340;

/** Our name over the whole width of the page. The letters answer to a mouse only. */
export function Wordmark() {
  const ref = useRef<HTMLParagraphElement>(null);
  const calm = useCalm();
  useEffect(() => {
    const box = ref.current;
    if (!box || calm || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const letters = [...box.children] as HTMLElement[];
    const weights = letters.map(() => THIN);
    let mouse = { x: -9999, y: -9999 };
    let frame = 0;
    const step = () => {
      frame = 0;
      const places = letters.map((l) => l.getBoundingClientRect());
      let moving = false;
      letters.forEach((letter, i) => {
        const { left, width, top, height } = places[i];
        const far = Math.hypot(left + width / 2 - mouse.x, top + height / 2 - mouse.y);
        const goal = THIN + (FULL - THIN) * Math.max(0, 1 - far / NEAR) ** 2;
        const next = weights[i] + (goal - weights[i]) * 0.22;
        if (Math.abs(next - goal) > 1) moving = true;
        if (Math.abs(next - weights[i]) < 0.1) return;
        weights[i] = next;
        letter.style.fontVariationSettings = `"wght" ${Math.round(next)}, "wdth" 120, "opsz" 14`;
      });
      if (moving) frame = requestAnimationFrame(step);
    };
    const soon = (x: number, y: number) => {
      mouse = { x, y };
      if (!frame) frame = requestAnimationFrame(step);
    };
    const onMove = (e: PointerEvent) => soon(e.clientX, e.clientY);
    const onLeave = () => soon(-9999, -9999);
    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(frame);
      letters.forEach((letter) => letter.style.removeProperty("font-variation-settings"));
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, [calm]);
  return (
    <p className="wide-mark" ref={ref} aria-hidden="true">
      {[...NAME].map((letter, i) => (
        <span key={i}>{letter}</span>
      ))}
    </p>
  );
}
