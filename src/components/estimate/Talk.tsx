"use client";

import type { Ref } from "react";
import { motion } from "motion/react";
import { day } from "@/lib/estimate/format";
import type { View } from "@/lib/estimate/schema";
import { Day } from "./Day";
import { initials } from "./initials";
import { EASE } from "./motion";
import type { Text } from "./text";
import type { Aside } from "./useAnswers";
import { Write } from "./Write";

interface Props {
  view: View;
  text: Text;
  draft: string;
  /** Some of the draft was written elsewhere on the page and did not go out. */
  moved: boolean;
  /** Words from forms that are gone, which cannot be put into the field. */
  asides: Aside[];
  onDraft: (words: string) => void;
  /** Without it the talk is only read. */
  onSend?: () => void;
  busy: boolean;
  error?: string;
  ref?: Ref<HTMLElement>;
}

/** Questions and answers. The contractor's note is the first message. Always plain text. */
export function Talk({ view, text, draft, moved, asides, onDraft, onSend, busy, error, ref }: Props) {
  const { w, say, paper, lang } = text;
  const note = paper.note ? [{ from: "company" as const, text: paper.note, line: undefined, at: view.snapshot.date }] : [];
  const messages = [...note, ...view.chat];
  const face = initials(view.company.name);
  return (
    <section ref={ref}>
      <h2>{w.msgs}</h2>
      {messages.length === 0 && <p className="mute">{w.none}</p>}
      {/* Read out when one is added. */}
      <div aria-live="polite">
        {messages.length > 0 && (
          <ol className="talk" role="list">
            {messages.map((m, i) => (
              <motion.li
                key={i}
                className={m.from === "client" ? "me mv" : face ? "faced mv" : "mv"}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, ease: EASE }}
              >
                {m.from !== "client" && face && (
                  <i className="face" aria-hidden="true">
                    {face}
                  </i>
                )}
                <p>
                  {m.line && say(w.about, { x: m.line })}
                  <bdi>{m.text}</bdi>
                </p>
                <span>
                  {m.from === "client" ? w.you : <bdi>{view.company.name}</bdi>}
                  {day(m.at, lang) && (
                    <>
                      , <Day at={m.at} lang={lang} style="short" />
                    </>
                  )}
                </span>
              </motion.li>
            ))}
          </ol>
        )}
      </div>
      {onSend && (
        <Write
          label={text.plain(w.ph)}
          sendLabel={w.send}
          value={draft}
          onChange={onDraft}
          onSend={onSend}
          busy={busy}
          error={error}
          note={moved ? w.notYet : undefined}
          tooLong={w.long}
        />
      )}
      {asides.map(({ why, words }) => (
        <div key={why + words} className="aside" role="status">
          <p>{why === "wait" ? w.wait : w.unsure}</p>
          <p>
            <bdi>{words}</bdi>
          </p>
        </div>
      ))}
    </section>
  );
}
