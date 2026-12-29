"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { motion } from "motion/react";

export interface Spot {
  x: number;
  y: number;
}

const LASTS_MS = 4300;

/** The approved page grows out of the button that was pressed, once, over the old one. */
export function Moment({ from, onEnd, children }: { from: Spot | null; onEnd: () => void; children: ReactNode }) {
  const end = useRef(onEnd);
  useEffect(() => {
    end.current = onEnd;
  });
  useEffect(() => {
    const root = document.documentElement;
    root.style.overflow = "hidden";
    const timer = setTimeout(() => end.current(), LASTS_MS);
    return () => {
      clearTimeout(timer);
      root.style.overflow = "";
    };
  }, []);
  const { x, y } = from ?? { x: window.innerWidth / 2, y: window.innerHeight * 0.8 };
  const reach = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
  return (
    <motion.div
      className="moment"
      initial={{ clipPath: `circle(28px at ${x}px ${y}px)` }}
      animate={{ clipPath: `circle(${reach + 40}px at ${x}px ${y}px)` }}
      transition={{ duration: 1.15, ease: [0.7, 0, 0.18, 1] }}
    >
      {children}
    </motion.div>
  );
}
