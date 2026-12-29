"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { Was } from "@/lib/estimate/schema";
import { Icon } from "./Icon";
import { EASE, useCalm } from "./motion";
import type { Text } from "./text";
import { Write } from "./Write";

interface Props {
  text: Text;
  was?: Was;
  /** Approved: the list stands, nothing opens. */
  done: boolean;
  busy: boolean;
  /** Resolves to true when the question is with the contractor, or to the words of what went wrong. */
  onAsk: (question: string, line: string) => Promise<true | string>;
}

/** The work, line by line. Every line can be asked about, right where it stands. */
export function Work({ text, was, done, busy, onAsk }: Props) {
  const { w, say, paper, money } = text;
  const calm = useCalm();
  const [hot, setHot] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [question, setQuestion] = useState("");
  const [asked, setAsked] = useState(false);
  const [error, setError] = useState<string>();
  const added = new Set(was?.new);

  const toggle = (id: string) => {
    setOpen(open === id ? null : id);
    setQuestion("");
    setAsked(false);
    setError(undefined);
  };
  const ask = async (id: string) => {
    if (busy || !question.trim()) return;
    setError(undefined);
    const result = await onAsk(question, id);
    if (result === true) setAsked(true);
    else setError(result || undefined);
  };

  return (
    <ul className="work" onPointerLeave={() => setHot(null)}>
      {paper.work.map((line) => {
        const isOpen = open === line.id && !done;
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
                {line.text}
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
                    {asked ? (
                      <p className="mute" role="status">
                        {w.asked}
                      </p>
                    ) : (
                      <Write
                        label={w.askL}
                        sendLabel={w.send}
                        value={question}
                        onChange={setQuestion}
                        onSend={() => ask(line.id)}
                        busy={busy}
                        error={error}
                        focus
                      />
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </li>
        );
      })}
      {was?.removed.map((gone, i) => (
        <li key={`gone${i}`} className="off">
          <del>{gone}</del>
          <span>{say(w.offL)}</span>
        </li>
      ))}
    </ul>
  );
}
