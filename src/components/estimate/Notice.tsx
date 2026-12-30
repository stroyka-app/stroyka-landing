"use client";

import { useEffect, useRef } from "react";
import { MotionConfig } from "motion/react";
import { LOOK_QUERY } from "@/lib/estimate/look";
import type { Lang } from "@/lib/estimate/schema";
import { WORDS } from "@/lib/estimate/words";
import { Edges } from "./Edges";
import { House } from "./House";
import { Pull } from "./Pull";
import { longest } from "./longest";

interface Props {
  kind: "gone" | "failed";
  lang: Lang;
  /** It takes the place of an estimate that was on screen. */
  instead?: boolean;
  /** Only a look (look.ts): trying again is one too. */
  look?: boolean;
}

/**
 * The page without an estimate. "gone": an unknown, closed or mistyped link, always the same words,
 * and nobody is named. "failed": we could not load it, and trying again may help.
 */
export function Notice({ kind, lang, instead = false, look = false }: Props) {
  const w = WORDS[lang];
  const title = kind === "gone" ? w.gone : w.failT;
  const heading = useRef<HTMLHeadingElement>(null);
  // The tab still had the company's name.
  useEffect(() => {
    document.title = w.doc;
  }, [w.doc]);
  useEffect(() => {
    if (!instead) return;
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [instead]);
  return (
    <MotionConfig reducedMotion="user">
      <div className="page" lang={lang}>
        <main className="hero gone">
          <House dark />
          <div className="head">
            <h1 ref={heading} tabIndex={-1} style={longest(title)}>
              {title}
            </h1>
            <p>{kind === "gone" ? w.goneP : w.failP}</p>
            {kind === "failed" && (
              <div className="again">
                {/* An empty address is this page: it works without scripts too. */}
                <Pull className="go" href={look ? LOOK_QUERY : "?"}>
                  {w.failB}
                </Pull>
              </div>
            )}
          </div>
        </main>
        <Edges evening={false} dim={false} />
      </div>
    </MotionConfig>
  );
}
