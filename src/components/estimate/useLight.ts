"use client";

import { useState, type PointerEvent } from "react";
import { useMotionTemplate, useScroll, useSpring, useTransform } from "motion/react";
import { useCalm } from "./motion";

const SOFT = { stiffness: 160, damping: 22, mass: 0.7 };
const TILT = 5;

/**
 * The card is a thing in the light: under a mouse it leans to the hand and the light on it follows, on
 * a phone the light passes over it as the page is scrolled. At rest it has no transform, so that its
 * letters stay sharp. For people who asked for less motion the light stands still.
 */
export function useLight() {
  const calm = useCalm();
  const [held, setHeld] = useState(false);
  const x = useSpring(0.5, SOFT);
  const y = useSpring(0, SOFT);
  const { scrollY } = useScroll();
  const passing = useTransform(scrollY, (at) => (calm ? 0 : Math.min(1, Math.max(0, at / 520)) * 70));
  const left = useTransform([x, passing], ([hand, page]: number[]) => (hand - 0.5) * 110 + 20 + page);
  const top = useTransform(y, (v) => v * 100);
  const rotateY = useTransform(x, (v) => (v - 0.5) * 2 * TILT);
  const rotateX = useTransform(y, [0, 1], [TILT, -TILT]);
  const background = useMotionTemplate`radial-gradient(420px 300px at ${left}% ${top}%, rgba(255, 255, 255, 0.85), rgba(255, 255, 255, 0) 70%)`;
  return {
    card: {
      style: held ? { rotateX, rotateY, transformPerspective: 1100 } : undefined,
      onPointerMove: (e: PointerEvent<HTMLElement>) => {
        if (calm || e.pointerType !== "mouse") return;
        const box = e.currentTarget.getBoundingClientRect();
        x.set((e.clientX - box.left) / box.width);
        y.set((e.clientY - box.top) / box.height);
        setHeld(true);
      },
      onPointerLeave: () => {
        x.set(0.5);
        y.set(0);
        setHeld(false);
      },
    },
    shine: { background },
  };
}
