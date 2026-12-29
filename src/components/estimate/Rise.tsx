"use client";

import { motion } from "motion/react";
import { longest } from "./longest";
import { EASE } from "./motion";

/** A heading whose words rise into place. Read aloud as one plain line. */
export function Rise({ text, delay }: { text: string; delay: number }) {
  return (
    <h1 tabIndex={-1} style={longest(text)}>
      <span className="sr">{text}</span>
      <span aria-hidden="true">
        {text.split(/\s+/).map((word, i) => (
          <span key={i} className="rise">
            <motion.span
              className="mv"
              initial={{ y: "115%" }}
              animate={{ y: 0 }}
              transition={{ duration: 0.95, delay: delay + i * 0.06, ease: EASE }}
            >
              {word}
            </motion.span>
          </span>
        ))}
      </span>
    </h1>
  );
}
