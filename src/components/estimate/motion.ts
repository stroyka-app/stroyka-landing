"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { useReducedMotion } from "motion/react";

export const EASE: [number, number, number, number] = [0.23, 1, 0.32, 1];

/**
 * True once the page runs and the reader asked for less motion. False on the server and in the
 * first client render, or React would find a difference (tasks/lessons.md, 2026-09-24). What must
 * stand still before that is in css/still.css.
 */
export function useCalm(): boolean {
  const reduce = useReducedMotion();
  const [here, setHere] = useState(false);
  useEffect(() => setHere(true), []);
  return here && !!reduce;
}

/** How visible a moving part is in the end, for css/still.css. */
export const ends = (opacity: number) => ({ "--o": opacity }) as CSSProperties;
