"use client";

import { useEffect, useState } from "react";
import { motion } from "motion/react";

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

/**
 * An amount whose digits roll into place, and roll again when it changes. Under each wheel stands
 * the digit itself: it gives the width, and it is what shows when nothing may move.
 */
export function Roll({ text }: { text: string }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setOn(true), 350);
    return () => clearTimeout(timer);
  }, []);
  const chars = [...text];
  return (
    <span className="roll">
      <span className="sr">{text}</span>
      {chars.map((c, i) => {
        // Counted from the end, so that 9,900 and 10,200 share their last digits.
        const place = chars.length - i;
        if (!/\d/.test(c)) {
          return (
            <span key={`s${place}`} className="sep" aria-hidden="true">
              {c}
            </span>
          );
        }
        return (
          <span key={place} className="dg" aria-hidden="true">
            <i>{c}</i>
            <motion.b
              initial={false}
              animate={{ y: `${on ? -Number(c) * 10 : 0}%` }}
              transition={{ type: "spring", duration: 1.1 + i * 0.07, bounce: 0.08 }}
            >
              {DIGITS.map((d) => (
                <em key={d}>{d}</em>
              ))}
            </motion.b>
          </span>
        );
      })}
    </span>
  );
}
