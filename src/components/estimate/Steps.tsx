"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { EASE } from "./motion";
import { Sketch } from "./Sketch";
import type { Text } from "./text";

const STEP = {
  off: { opacity: 0, y: 10 },
  on: { opacity: 1, y: 0, transition: { duration: 0.45, ease: EASE } },
};

/** Under a mouse a drawing draws itself again. */
function Drawing({ step, again }: { step: number; again: number }) {
  return <Sketch key={again} step={step} />;
}

/** "After you approve": three steps, one after another as they come into view. `talked`: there are messages, and the copy will hold them. */
export function Steps({ text: { w, say }, talked }: { text: Text; talked: boolean }) {
  const [again, setAgain] = useState([0, 0, 0]);
  const redraw = (i: number) => setAgain((was) => was.map((n, j) => (j === i ? n + 1 : n)));
  return (
    <section>
      <h2>{w.next}</h2>
      {/* role: Safari does not call a list without marks a list. */}
      <motion.ol
        role="list"
        className="steps"
        initial="off"
        whileInView="on"
        viewport={{ once: true, amount: 0.15 }}
        transition={{ staggerChildren: 0.14 }}
      >
        {[w.s1, w.s2, talked ? w.s3m : w.s3].map((step, i) => (
          <motion.li
            key={i}
            className="mv"
            variants={STEP}
            onPointerEnter={(e) => e.pointerType === "mouse" && redraw(i)}
          >
            <Drawing step={i} again={again[i]} />
            <p>
              <span className="sr">{i + 1}. </span>
              {say(step)}
            </p>
          </motion.li>
        ))}
      </motion.ol>
    </section>
  );
}
