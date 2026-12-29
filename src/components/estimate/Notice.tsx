"use client";

import type { Lang } from "@/lib/estimate/schema";
import { WORDS } from "@/lib/estimate/words";
import { Pull } from "./Pull";
import { longest } from "./longest";

/**
 * The page without an estimate. "gone": an unknown, closed or mistyped link, always the same words,
 * and nobody is named. "failed": we could not load it, and trying again may help.
 */
export function Notice({ kind, lang }: { kind: "gone" | "failed"; lang: Lang }) {
  const w = WORDS[lang];
  const title = kind === "gone" ? w.gone : w.failT;
  return (
    <div className="page" lang={lang}>
      <main className="hero gone">
        <div className="head">
          <h1 style={longest(title)}>{title}</h1>
          <p>{kind === "gone" ? w.goneP : w.failP}</p>
          {kind === "failed" && (
            <div className="again">
              {/* An empty address is this page: it works without scripts too. */}
              <Pull className="go" href="?">
                {w.failB}
              </Pull>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
