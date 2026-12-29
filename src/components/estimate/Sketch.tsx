"use client";

import { useRef } from "react";
import { motion, useInView } from "motion/react";
import { EASE } from "./motion";

/** Small drawings in the hand of the house above, one for each step. They draw themselves once. */
const DRAWINGS = [
  // His signature on the line.
  {
    pencil: ["M12 74H148", "M14 58l9 9M23 58l-9 9"],
    colour: ["M34 62C44 28 58 18 60 30c2 13-19 37-13 39 7 2 17-27 25-26 6 1-6 22 1 23 8 1 10-19 18-19 7 0-3 18 4 18 9 0 12-16 21-15 5 1 2 11 8 11 7 0 13-6 20-12"],
    ink: "#15305E",
    width: 2.4,
  },
  // A day in the calendar, circled.
  {
    pencil: [
      "M38 20h84a6 6 0 0 1 6 6v54a6 6 0 0 1-6 6H38a6 6 0 0 1-6-6V26a6 6 0 0 1 6-6Z",
      "M32 37H128M54 13v13M106 13v13",
      "M48 50h6M68 50h6M88 50h6M108 50h6M48 62h6M68 62h6M108 62h6M48 74h6M68 74h6M88 74h6",
    ],
    colour: ["M91 53c-9 0-14 5-13 11 1 6 8 9 15 8 7-1 12-6 10-12-2-6-10-9-18-5"],
    ink: "#A86A12",
    width: 2.2,
  },
  // The sheet he keeps, signed.
  {
    pencil: [
      "M56 10h40l16 16v58a4 4 0 0 1-4 4H56a4 4 0 0 1-4-4V14a4 4 0 0 1 4-4Z",
      "M96 10v16h16",
      "M62 36h38M62 46h38M62 56h24",
    ],
    colour: ["M64 74l7 7 15-17"],
    ink: "#2E7A55",
    width: 2.8,
  },
];

export function Sketch({ step }: { step: number }) {
  const { pencil, colour, ink, width } = DRAWINGS[step];
  // Asked of the whole picture: Safari never tells that a single line of it came into view.
  const ref = useRef<SVGSVGElement>(null);
  const seen = useInView(ref, { once: true, amount: 0.5 });
  const draw = (delay: number, duration: number) => ({
    className: "mv",
    fill: "none",
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    initial: { pathLength: 0, opacity: 0 },
    animate: seen ? { pathLength: 1, opacity: 1 } : { pathLength: 0, opacity: 0 },
    transition: {
      pathLength: { duration, delay, ease: EASE },
      opacity: { duration: 0.1, delay },
    },
  });
  const start = step * 0.18;
  return (
    <svg ref={ref} className="sketch" viewBox="0 0 160 96" aria-hidden="true">
      {pencil.map((d, i) => (
        <motion.path key={d} d={d} stroke="var(--forest)" strokeWidth="1.3" {...draw(start + i * 0.15, 0.9)} />
      ))}
      {colour.map((d) => (
        <motion.path key={d} d={d} stroke={ink} strokeWidth={width} {...draw(start + 0.75, 1.1)} />
      ))}
    </svg>
  );
}
