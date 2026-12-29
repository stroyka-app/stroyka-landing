"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { Was } from "@/lib/estimate/schema";
import { Icon } from "./Icon";
import { EASE, useCalm } from "./motion";
import type { Text } from "./text";
import type { useAnswers } from "./useAnswers";
import { Write } from "./Write";

interface Props {
  text: Text;
  was?: Was;
  /** Approved: the list stands, nothing opens. */
  done: boolean;
  busy: boolean;
  lines: ReturnType<typeof useAnswers>["lines"];
}

/** The work, line by line. Every line can be asked about, right where it stands. */
export function Work({ text, was, done, busy, lines }: Props) {
  const { w, say, paper, money } = text;
  const calm = useCalm();
  const [hot, setHot] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const added = new Set(was?.new);

  const toggle = (id: string) => {
    setOpen(open === id ? null : id);
    if (open !== id) lines.again(id);
  };

  return (
    <ul className="work" onPointerLeave={() => setHot(null)}>
      {paper.work.map((line) => {
        const isOpen = open === line.id && !done;
        const ask = lines.asks[line.id];
        const error = lines.failed(line.id);
        return (
          <li
            key={line.id}
            className={isOpen ? "open" : undefined}
            onPointerEnter={(e) => e.pointerType === "mouse" && setHot(line.id)}
          >
            {hot === line.id && !done && (
              <motion.i layoutId="hot" className="hot" transition={{ type: "spring", duration: 0.4, bounce: 0.12 }} />
            )}
            <button type="button" disabled={done} aria-expanded={done ? undefined : isOpen} onClick={() => toggle(line.id)}>
              <span>
                <bdi>{line.text}</bdi>
                {added.has(line.id) && <mark>{w.newL}</mark>}
              </span>
              {line.price !== undefined && <b>{money(line.price)}</b>}
              {!done && (
                <em>
                  <Icon name="ask" />
                  <span className="sr">{w.askL}</span>
                </em>
              )}
            </button>
            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div
                  className="fold"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: calm ? 0 : 0.32, ease: EASE }}
                >
                  <div>
                    {ask?.sent ? (
                      <p className="mute" role="status">
                        {w.asked}
                      </p>
                    ) : (
                      <Write
                        label={w.askL}
                        sendLabel={w.send}
                        value={ask?.text ?? ""}
                        onChange={(words) => lines.write(line.id, line.text, words)}
                        onSend={() => lines.send(line.id)}
                        busy={busy}
                        error={error}
                        tooLong={w.long}
                        focus
                      />
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
            {!isOpen && !done && error && (
              <p className="err" role="alert">
                {error}
              </p>
            )}
          </li>
        );
      })}
      {was?.removed.map((gone, i) => (
        <li key={`gone${i}`} className="off">
          <del>
            <bdi>{gone}</bdi>
          </del>
          <span>{say(w.offL)}</span>
        </li>
      ))}
    </ul>
  );
}
