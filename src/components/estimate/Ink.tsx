"use client";

import { motion } from "motion/react";
import type { InkShape } from "@/lib/estimate/signature";

/** A drawn signature. `play`: it writes itself, once. */
export function Ink({ ink, play, delay = 0 }: { ink: InkShape; play: boolean; delay?: number }) {
  const each = 1.3 / ink.paths.length;
  return (
    <svg className="ink" viewBox={ink.box} preserveAspectRatio="xMinYMid meet" aria-hidden="true">
      {ink.paths.map((d, i) => (
        <motion.path
          key={i}
          className="mv"
          d={d}
          initial={play ? { pathLength: 0, opacity: 0 } : false}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{
            pathLength: { duration: each, delay: delay + i * each, ease: "easeInOut" },
            opacity: { duration: 0.01, delay: delay + i * each },
          }}
        />
      ))}
    </svg>
  );
}
