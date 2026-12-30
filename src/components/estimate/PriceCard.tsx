"use client";

import type { CSSProperties, ReactNode, Ref } from "react";
import { motion } from "motion/react";
import type { View } from "@/lib/estimate/schema";
import { EASE } from "./motion";
import { Parts } from "./Parts";
import { Roll } from "./Roll";
import type { Text } from "./text";
import { useLight } from "./useLight";
import { WithoutScript } from "./WithoutScript";

/** The length of the price sets its size: it always fits on one line. */
export const sized = (price: string) => ({ "--n": Math.max(4, [...price].length) }) as CSSProperties;

/** The total and what it is made of, until when, what is new, and on a computer the buttons. */
interface Props {
  view: View;
  text: Text;
  children: ReactNode;
  ref?: Ref<HTMLElement>;
}

export function PriceCard({ view, text, children, ref }: Props) {
  const { w, say, price } = text;
  const { was, snapshot: s, state } = view;
  const expired = state === "expired";
  const before = was?.total_with_tax;
  const light = useLight();
  return (
    <aside ref={ref} {...light.hand}>
      <motion.div
        className="card mv"
        {...light.card}
        initial={{ opacity: 0, y: 36 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1, delay: 0.45, ease: EASE }}
      >
        <motion.i className="shine" style={light.shine} aria-hidden="true" />
        <p className="lab">{w.total}</p>
        <p className="price" style={sized(price)}>
          <Roll text={price} />
        </p>
        <Parts snapshot={s} w={w} money={text.money} />
        {s.valid_until && <p className={expired ? "when bad" : "when"}>{say(expired ? w.ended : w.until)}</p>}
        {was && (
          <div className="news" role="status">
            <b>{say(w.updT)}</b>
            {before !== undefined && before !== s.total_with_tax && (
              <p>{say(w.updP, { a: text.money(before, was.currency), b: price })}</p>
            )}
          </div>
        )}
        {state === "declined" && (
          <div className="news" role="status">
            <p>{say(s.valid_until ? w.nD : w.nD0)}</p>
          </div>
        )}
        <WithoutScript company={view.company} text={text} />
        {children && <div className="act">{children}</div>}
      </motion.div>
    </aside>
  );
}
