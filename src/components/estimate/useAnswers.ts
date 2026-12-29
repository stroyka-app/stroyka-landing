"use client";

import { useEffect, useState } from "react";
import { sameWords, says } from "@/lib/estimate/paper";
import { nameToSign } from "@/lib/estimate/person";
import type { View } from "@/lib/estimate/schema";
import { fitSignature } from "@/lib/estimate/signature";
import { fill } from "@/lib/estimate/words";
import type { Declining } from "./NotNow";
import type { Signing } from "./Sign";
import type { Text } from "./text";
import type { Sent, useEstimate } from "./useEstimate";

/** A question about one line of the work, as far as it has come. */
export interface LineAsk {
  text: string;
  /** The line's own words, for when the line goes away before the question went out. */
  about: string;
  sent?: boolean;
  error?: string;
}

type Failed = Partial<Record<"sign" | "no" | "date" | "talk", string>>;

const NOT_NOW: Declining = { reason: null, words: "" };
const add = (draft: string, more: string) => (says(draft) ? `${draft}\n${more}` : more);

type Page = Pick<ReturnType<typeof useEstimate>, "busy" | "answer">;

/**
 * What the client is writing, and sending it. It lives here, above the panels and the lines, so that
 * closing or folding one never loses a word. A reply clears only what was sent.
 */
export function useAnswers(view: View, text: Text, { busy, answer }: Page) {
  const { state, version } = view;
  const [signing, setSigning] = useState<Signing>({
    name: nameToSign(view.snapshot.client.name), lines: [], typed: false, words: "", withWords: false,
  });
  const [declining, setDeclining] = useState<Declining>(NOT_NOW);
  const [asks, setAsks] = useState<Record<string, LineAsk>>({});
  const [draft, setDraft] = useState("");
  /** Words that came to the message field from another place, and did not go out. */
  const [moved, setMoved] = useState(false);
  const [failed, setFailed] = useState<Failed>({});

  const [last, setLast] = useState({ state, version });
  if (last.state !== state || last.version !== version) {
    setLast({ state, version });
    setFailed({ talk: failed.talk });
    // The name stays; a signature belongs to the version it was drawn for.
    if (last.version !== version) setSigning({ ...signing, lines: [] });
  }

  // A form that is no longer offered: what is left in it did not go out and moves to the message
  // field. Not while an answer is on its way: its words may just be arriving.
  useEffect(() => {
    if (busy) return;
    const noSigning = state === "approved" || state === "expired";
    const noDeclining = state !== "open";
    const here = new Set(view.snapshot.work.map((l) => l.id));
    const lost = Object.entries(asks).filter(([id]) => state === "approved" || !here.has(id));
    const left = [
      ...(noSigning ? [signing.words] : []),
      ...(noDeclining ? [declining.words] : []),
      ...lost.map(([, ask]) => (says(ask.text) ? fill(text.w.about, { x: ask.about }) + ask.text : "")),
    ].filter(says);
    if (left.length > 0) {
      setDraft((now) => left.reduce(add, now));
      setMoved(true);
    }
    if (noSigning && signing.words) setSigning((s) => ({ ...s, words: "" }));
    if (noDeclining && declining !== NOT_NOW) setDeclining(NOT_NOW);
    if (lost.length > 0) {
      const gone = new Set(lost.map(([id]) => id));
      setAsks((all) => Object.fromEntries(Object.entries(all).filter(([id]) => !gone.has(id))));
    }
  }, [busy, state, view, asks, signing.words, declining, text.w.about]);

  const fail = (what: keyof Failed, why?: string) => setFailed((all) => ({ ...all, [what]: why }));
  /** Nothing to say when the page itself has changed: it shows what the server says. */
  const problem = ({ reply, now }: Sent) =>
    now && (now.version !== version || now.state !== state) ? undefined : text.why(reply);
  const whyNot = ({ reply, saved }: Sent) => (saved ? undefined : text.why(reply));

  const approve = () => {
    fail("sign");
    const { name, lines, typed, words } = signing;
    const content = {
      do: "approve" as const,
      version,
      name: name.trim(),
      ...(typed ? {} : { signature: fitSignature(lines) }),
      ...(says(words) ? { words } : {}),
    };
    void answer(content, "sign", (sent) => {
      if (sent.saved) setSigning((now) => (sameWords(now.words, words) ? { ...now, words: "" } : now));
      fail("sign", problem(sent));
    });
  };

  const decline = () => {
    fail("no");
    const { reason, words } = declining;
    const content = {
      do: "decline" as const,
      version,
      ...(reason ? { reason } : {}),
      ...(says(words) ? { words } : {}),
    };
    void answer(content, "no", (sent) => {
      if (sent.saved) setDeclining((now) => (sameWords(now.words, words) ? { ...now, words: "" } : now));
      fail("no", problem(sent));
    });
  };

  const setAsk = (id: string, change: (ask: LineAsk) => LineAsk) =>
    setAsks((all) => (all[id] ? { ...all, [id]: change(all[id]) } : all));

  const lines = {
    asks,
    write: (id: string, about: string, words: string) => setAsks((all) => ({ ...all, [id]: { text: words, about } })),
    /** Another question can follow the one that was sent. */
    again: (id: string) => setAsk(id, ({ sent, ...rest }) => (sent ? { ...rest, text: "" } : rest)),
    send: (id: string) => {
      const words = asks[id]?.text ?? "";
      if (!says(words)) return;
      setAsk(id, (now) => ({ ...now, error: undefined }));
      void answer({ do: "ask", version, text: words, line: id }, `line:${id}`, (sent) =>
        setAsk(id, (now) => {
          if (!sent.saved) return { ...now, error: whyNot(sent) };
          return sameWords(now.text, words) ? { about: now.about, text: "", sent: true } : { ...now, error: undefined };
        }),
      );
    },
  };

  const write = (words: string) => {
    setDraft(words);
    if (!says(words)) setMoved(false);
  };

  const talk = () => {
    if (!says(draft)) return;
    const words = draft;
    fail("talk");
    void answer({ do: "ask", version, text: words }, "talk", (sent) => {
      if (sent.saved) {
        setDraft((now) => (sameWords(now, words) ? "" : now));
        setMoved(false);
      }
      fail("talk", whyNot(sent));
    });
  };

  const askDate = () => {
    fail("date");
    void answer({ do: "ask", version, text: text.w.expM }, "date", (sent) => fail("date", whyNot(sent)));
  };

  return {
    signing, setSigning, declining, setDeclining, draft, moved, write, failed, approve, decline, lines, talk, askDate,
  };
}
