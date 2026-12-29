"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { motion } from "motion/react";
import { useCalm } from "./motion";

export type Pane = readonly [x: number, y: number, w: number, h: number];

/** How near the hand has to be, in the drawing's own measure. */
const NEAR = 74;

interface Props {
  panes: readonly Pane[];
  light: string;
  glow: string;
  /** Somebody is at home: these stay lit once the house is drawn. */
  home: boolean;
}

/** The light behind the glass while the house is still a drawing. Windows near the mouse light up. */
export function Lamps({ panes, light, glow, home }: Props) {
  const ref = useRef<SVGGElement>(null);
  const calm = useCalm();
  useEffect(() => {
    const group = ref.current;
    const svg = group?.ownerSVGElement;
    if (!group || !svg || calm || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    let frame = 0;
    /** Where the mouse stands in the window; none when it has left. */
    let mouse: DOMPoint | null = null;
    const look = () => {
      frame = 0;
      const matrix = svg.getScreenCTM();
      const hand = matrix && mouse?.matrixTransform(matrix.inverse());
      [...group.children].forEach((lamp, i) => {
        const [x, y, w, h] = panes[i];
        lamp.classList.toggle("on", !!hand && Math.hypot(x + w / 2 - hand.x, y + h / 2 - hand.y) < NEAR);
      });
    };
    const soon = () => {
      if (!frame) frame = requestAnimationFrame(look);
    };
    const onMove = (e: PointerEvent) => {
      mouse = new DOMPoint(e.clientX, e.clientY);
      soon();
    };
    const onLeave = () => {
      mouse = null;
      soon();
    };
    // The page can also be scrolled away under a mouse that rests.
    const onScroll = () => {
      if (mouse) soon();
    };
    const html = document.documentElement;
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    html.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("scroll", onScroll);
      html.removeEventListener("pointerleave", onLeave);
    };
  }, [calm, panes]);
  return (
    <g ref={ref}>
      {panes.map(([x, y, w, h], i) => (
        <g key={i} className="lamp">
          <motion.g
            className="mv"
            initial={{ opacity: 0 }}
            animate={{ opacity: home ? 1 : 0 }}
            style={{ "--o": home ? 1 : 0 } as CSSProperties}
            transition={{ duration: 1.2, delay: 3.1 }}
          >
            <Glass x={x} y={y} w={w} h={h} light={light} glow={glow} />
          </motion.g>
          <g className="near">
            <Glass x={x} y={y} w={w} h={h} light={light} glow={glow} />
          </g>
        </g>
      ))}
    </g>
  );
}

function Glass({ x, y, w, h, light, glow }: { x: number; y: number; w: number; h: number; light: string; glow: string }) {
  return (
    <>
      <ellipse cx={x + w / 2} cy={y + h / 2} rx={w * 1.05} ry={h * 0.95} fill={glow} />
      <rect x={x} y={y} width={w} height={h} fill={light} />
    </>
  );
}
