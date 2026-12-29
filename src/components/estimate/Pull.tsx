"use client";

import type { PointerEvent, ReactNode } from "react";
import { motion, useSpring, useTransform } from "motion/react";
import { useCalm } from "./motion";

const SPRING = { stiffness: 320, damping: 18, mass: 0.6 };
const clamp = (v: number, max: number) => Math.max(-max, Math.min(max, v));

interface Props {
  children: ReactNode;
  className: string;
  label?: string;
  onClick?: () => void;
  type?: "button" | "submit";
  disabled?: boolean;
  /** Sent and waiting. Stays focusable, so that the keyboard keeps its place. */
  busy?: boolean;
  href?: string;
  newTab?: boolean;
}

/**
 * Our sites' magnetic button (stroyka-hq Magnetic.tsx): the button leans to the pointer, its label a
 * little further, and light follows inside. A finger gets the press only.
 */
export function Pull({ children, className, label, onClick, type = "button", disabled, busy, href, newTab }: Props) {
  const calm = useCalm();
  const x = useSpring(0, SPRING);
  const y = useSpring(0, SPRING);
  const inX = useTransform(x, (v) => v * 0.45);
  const inY = useTransform(y, (v) => v * 0.45);

  const lean = (e: PointerEvent<HTMLElement>) => {
    if (calm || e.pointerType !== "mouse") return;
    const box = e.currentTarget.getBoundingClientRect();
    x.set(clamp((e.clientX - box.left - box.width / 2) * 0.22, 14));
    y.set(clamp((e.clientY - box.top - box.height / 2) * 0.3, 9));
    e.currentTarget.style.setProperty("--x", `${e.clientX - box.left}px`);
    e.currentTarget.style.setProperty("--y", `${e.clientY - box.top}px`);
  };
  const rest = () => {
    x.set(0);
    y.set(0);
  };
  const shared = {
    className: `pull ${className}`,
    "aria-label": label,
    style: { x, y },
    whileTap: { scale: 0.97 },
    onPointerMove: lean,
    onPointerLeave: rest,
  };
  const inside = <motion.span style={{ x: inX, y: inY }}>{children}</motion.span>;

  if (href) {
    return (
      <motion.a {...shared} href={href} {...(newTab ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
        {inside}
      </motion.a>
    );
  }
  return (
    <motion.button {...shared} type={type} disabled={disabled} aria-disabled={busy || undefined} onClick={onClick}>
      {inside}
    </motion.button>
  );
}
