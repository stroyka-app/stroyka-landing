"use client";

import { useEffect, useRef } from "react";
import { motion } from "motion/react";
import type { View } from "@/lib/estimate/schema";
import { inkOf } from "@/lib/estimate/signature";
import { Day } from "./Day";
import { House } from "./House";
import { Ink } from "./Ink";
import { EASE } from "./motion";
import { sized } from "./PriceCard";
import { Parts } from "./Parts";
import { Pull } from "./Pull";
import { longest } from "./longest";
import { Rise } from "./Rise";
import { Script } from "./Script";
import type { Text } from "./text";
import { Top } from "./Top";

interface Props {
  view: View;
  text: Text;
  copyHref: string;
  /** Approved just now, before his eyes. */
  play?: boolean;
  /** The keyboard and the screen reader go to "Approved". */
  focus?: boolean;
}

/** The approved page: the word, the signed card, a copy to keep, the house finished. */
export function Done({ view, text, copyHref, play = false, focus = false }: Props) {
  const { w, say, paper, lang, price } = text;
  const answer = view.answer;
  const byPhone = answer?.by_phone ?? false;
  const name = answer?.name || view.snapshot.client.name || "";
  const ink = byPhone ? null : inkOf(answer?.signature);
  /** A yes by phone has no signature, and no room is kept for one. */
  const signed = !byPhone && (ink !== null || name !== "");
  const head = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (focus) head.current?.querySelector("h1")?.focus({ preventScroll: true });
  }, [focus]);
  const come = (delay: number) => ({
    initial: play ? { opacity: 0, y: 30 } : (false as const),
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.95, delay, ease: EASE },
  });
  const title = byPhone ? w.okBy : w.ok;
  return (
    <header className="hero done">
      <House built play={play} />
      <Top company={view.company} text={text} />
      <div className="fin">
        <div className="say" role="status" ref={head}>
          {play ? <Rise text={title} delay={0.75} /> : <h1 tabIndex={-1} style={longest(title)}>{title}</h1>}
          <motion.p className="mv" {...come(1.15)}>
            {say(w.okP)}
          </motion.p>
        </div>
        <motion.div className="deed mv" {...come(1.05)}>
          <p className="lab">{paper.title}</p>
          <p className="price" style={sized(price)}>
            {price}
          </p>
          <Parts snapshot={view.snapshot} w={w} money={text.money} />
          {signed && <div className="sigd">{ink ? <Ink ink={ink} play={play} delay={1.7} /> : <Script text={name} />}</div>}
          <div className={signed ? "by" : "by alone"}>
            <b>
              <bdi>{name}</bdi>
            </b>
            <span>
              <Day at={answer?.at} lang={lang} fixed={byPhone} />
            </span>
          </div>
        </motion.div>
        <motion.div className="keep mv" {...come(1.35)}>
          <Pull className="light" href={copyHref} newTab>
            {w.copy}
          </Pull>
        </motion.div>
      </div>
    </header>
  );
}
