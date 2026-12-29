"use client";

import { motion } from "motion/react";
import { EASE } from "./motion";
import type { Text } from "./text";

const STEP = {
  off: { opacity: 0, y: 10 },
  on: { opacity: 1, y: 0, transition: { duration: 0.45, ease: EASE } },
};

/** "After you approve": three steps, one after another as they come into view. `talked`: there are messages, and the copy will hold them. */
export function Steps({ text: { w, say }, talked }: { text: Text; talked: boolean }) {
  return (
    <section>
      <h2>{w.next}</h2>
      <motion.ol
        className="steps"
        initial="off"
        whileInView="on"
        viewport={{ once: true, amount: 0.4 }}
        transition={{ staggerChildren: 0.14 }}
      >
        {[w.s1, w.s2, talked ? w.s3m : w.s3].map((step, i) => (
          <motion.li key={i} className="mv" variants={STEP}>
            <span>{i + 1}</span>
            <p>{say(step)}</p>
          </motion.li>
        ))}
      </motion.ol>
    </section>
  );
}
