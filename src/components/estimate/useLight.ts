"use client";

import { useRef, useState, type PointerEvent } from "react";
import { useMotionTemplate, useMotionValueEvent, useScroll, useSpring, useTransform } from "motion/react";
import { useCalm } from "./motion";

const SOFT = { stiffness: 160, damping: 22, mass: 0.7 };
const TILT = 5;

/**
 * The card is a thing in the light: under a mouse it leans to the hand and the light on it follows, on
 * a phone the light passes over it as the page is scrolled. When the hand goes it settles, and once it
 * has come to rest it has no transform, so that its letters stay sharp. For people who asked for less
 * motion the light stands still.
 */
export function useLight() {
  const calm = useCalm();
  const card = useRef<HTMLDivElement>(null);
  /** The hand is on the card. */
  const over = useRef(false);
  /** The card leans, or is still settling. */
  const [leaning, setLeaning] = useState(false);
  const x = useSpring(0.5, SOFT);
  const y = useSpring(0, SOFT);
  const rotateX = useSpring(0, SOFT);
  const rotateY = useSpring(0, SOFT);
  const { scrollY } = useScroll();
  const passing = useTransform(scrollY, (at) => (calm ? 0 : Math.min(1, Math.max(0, at / 520)) * 70));
  const left = useTransform([x, passing], ([hand, page]: number[]) => (hand - 0.5) * 110 + 20 + page);
  const top = useTransform(y, (v) => v * 100);
  const background = useMotionTemplate`radial-gradient(420px 300px at ${left}% ${top}%, rgba(255, 255, 255, 0.85), rgba(255, 255, 255, 0) 70%)`;

  const settled = () => {
    if (!over.current && rotateX.get() === 0 && rotateY.get() === 0) setLeaning(false);
  };
  useMotionValueEvent(rotateX, "change", settled);
  useMotionValueEvent(rotateY, "change", settled);
  const leave = () => {
    if (!over.current) return;
    over.current = false;
    x.set(0.5);
    y.set(0);
    rotateX.set(0);
    rotateY.set(0);
    settled();
  };
  const move = (e: PointerEvent<HTMLElement>) => {
    const flat = card.current;
    if (calm || e.pointerType !== "mouse" || !flat) return;
    // Its place on the page without the lean: a leaning edge would come and go under the hand.
    const page = e.currentTarget.getBoundingClientRect();
    const right = (e.clientX - page.left - flat.offsetLeft) / flat.offsetWidth;
    const down = (e.clientY - page.top - flat.offsetTop) / flat.offsetHeight;
    if (right < 0 || right > 1 || down < 0 || down > 1) return leave();
    over.current = true;
    x.set(right);
    y.set(down);
    rotateX.set((0.5 - down) * 2 * TILT);
    rotateY.set((right - 0.5) * 2 * TILT);
    setLeaning(true);
  };
  return {
    /** For the element round the card, which does not lean. */
    hand: { onPointerMove: move, onPointerLeave: leave },
    card: { ref: card, style: leaning ? { rotateX, rotateY, transformPerspective: 1100 } : undefined },
    shine: { background },
  };
}
