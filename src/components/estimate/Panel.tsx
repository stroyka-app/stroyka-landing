"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion, useIsPresent } from "motion/react";
import { Icon } from "./Icon";
import { useKeyboard } from "./useKeyboard";

const SLIDE = { type: "spring" as const, duration: 0.5, bounce: 0 };
const REACHABLE = "button:not(:disabled), input, textarea, a[href]";

interface Props {
  children: ReactNode;
  onClose: () => void;
  closeLabel: string;
  /** What had the keyboard before. The page behind is inert, so it cannot be asked any more. */
  opener: Element | null;
}

/**
 * The sheet from below on a phone, the card at the right on a computer. The keyboard stays inside
 * while it is open and goes back to where it was; Esc closes.
 */
export function Panel({ children, onClose, closeLabel, opener }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useKeyboard(ref);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  const [axis] = useState<"x" | "y">(() => (window.matchMedia("(min-width: 900px)").matches ? "x" : "y"));

  const [before] = useState(opener);
  useEffect(() => {
    const panel = ref.current;
    panel?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.isComposing) close.current();
      if (e.key !== "Tab" || !panel) return;
      const stops = [...panel.querySelectorAll<HTMLElement>(REACHABLE)];
      const here = stops.indexOf(document.activeElement as HTMLElement);
      const leaving = e.shiftKey ? here <= 0 : here === -1 || here === stops.length - 1;
      if (!leaving) return;
      e.preventDefault();
      stops[e.shiftKey ? stops.length - 1 : 0]?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      if (before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true });
    };
  }, [before]);

  // Where the browser has no inert (Safari before 15.5) the page behind can be reached: Safari's Tab
  // passes over buttons and would walk out of the panel. Not while it slides away.
  const present = useIsPresent();
  useEffect(() => {
    if (!present) return;
    const onFocus = (e: FocusEvent) => {
      const panel = ref.current;
      if (panel && e.target instanceof Node && !panel.contains(e.target)) panel.focus({ preventScroll: true });
    };
    document.addEventListener("focusin", onFocus);
    return () => document.removeEventListener("focusin", onFocus);
  }, [present]);

  return (
    <>
      <motion.div
        className="shade"
        onClick={onClose}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.3 }}
      />
      <motion.div
        ref={ref}
        tabIndex={-1}
        className="panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="panel-title"
        initial={{ [axis]: "106%" }}
        animate={{ [axis]: 0 }}
        exit={{ [axis]: "106%" }}
        transition={SLIDE}
      >
        <button type="button" className="x" aria-label={closeLabel} onClick={onClose}>
          <Icon name="close" />
        </button>
        {children}
      </motion.div>
    </>
  );
}
