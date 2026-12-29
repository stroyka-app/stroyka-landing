"use client";

import { useEffect, useRef, useState } from "react";
import { hasSaid, sameWords, wasSaid } from "@/lib/estimate/paper";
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
const add = (draft: string, more: string) => (draft.trim() ? `${draft}\n${more}` : more);

/**
 * What the client is writing, and sending it. It lives here, above the panels and the lines, so that
 * closing or folding one never loses a word. A reply clears only what was sent.
 */
export function useAnswers(view: View, text: Text, answer: ReturnType<typeof useEstimate>["answer"]) {
  const { state, version } = view;
  const [signing, setSigning] = useState<Signing>({
    name: nameToSign(view.snapshot.client.name), lines: [], typed: false, words: "", withWords: false,
  });
  const [declining, setDeclining] = useState<Declining>(NOT_NOW);
  const [asks, setAsks] = useState<Record<string, LineAsk>>({});
  const [draft, setDraft] = useState("");
  const [failed, setFailed] = useState<Failed>({});

  const [last, setLast] = useState({ state, version });
  if (last.state !== state || last.version !== version) {
    setLast({ state, version });
    setFailed({ talk: failed.talk });
    // The name stays; a signature belongs to the version it was drawn for.
    if (last.version !== version) setSigning({ ...signing, lines: [] });
  }

  // A form that is no longer offered: what was written in it and not sent goes to the message field.
  const settled = useRef({ state, version });
  useEffect(() => {
    const before = settled.current;
    if (before.state === state && before.version === version) return;
    settled.current = { state, version };
    const approved = state === "approved";
    const here = new Set(view.snapshot.work.map((l) => l.id));
    const lost = Object.entries(asks).filter(([id]) => approved || !here.has(id));
    const words = [
      ...(approved ? [signing.words] : []),
      ...(approved || state === "declined" ? [declining.words] : []),
    ].filter((said) => said.trim() && !hasSaid(view, said));
    const questions = lost
      .filter(([, ask]) => ask.text.trim() && !hasSaid(view, ask.text))
      .map(([, ask]) => fill(text.w.about, { x: ask.about }) + ask.text);
    [...words, ...questions].forEach((one) => setDraft((d) => add(d, one)));
    if (approved) setSigning((s) => ({ ...s, words: "" }));
    if (approved || state === "declined") setDeclining(NOT_NOW);
    if (lost.length > 0) {
      const gone = new Set(lost.map(([id]) => id));
      setAsks((all) => Object.fromEntries(Object.entries(all).filter(([id]) => !gone.has(id))));
    }
  }, [state, version, view, asks, signing.words, declining.words, text.w.about]);

  const fail = (what: keyof Failed, why?: string) => setFailed((all) => ({ ...all, [what]: why }));
  /** Nothing to say when the page itself has changed: it shows what the server says. */
  const problem = ({ reply, now }: Sent) => {
    if (reply === "waiting" || (now && (now.version !== version || now.state !== state))) return undefined;
    return text.why(reply);
  };

  const approve = async () => {
    fail("sign");
    const { name, lines, typed, words } = signing;
    const sent = await answer({
      do: "approve",
      version,
      name: name.trim(),
      ...(typed ? {} : { signature: fitSignature(lines) }),
      ...(words.trim() ? { words } : {}),
    });
    fail("sign", problem(sent));
  };

  const decline = async () => {
    fail("no");
    const { reason, words } = declining;
    const sent = await answer({
      do: "decline",
      version,
      ...(reason ? { reason } : {}),
      ...(words.trim() ? { words } : {}),
    });
    fail("no", problem(sent));
  };

  const ask = async (words: string, line?: string) => {
    const sent = await answer({ do: "ask", version, text: words, ...(line ? { line } : {}) });
    const saved = sent.reply === "ok" || (!!sent.now && wasSaid(view, sent.now, words, line));
    return { saved, why: saved || sent.reply === "waiting" ? undefined : text.why(sent.reply) };
  };

  const setAsk = (id: string, change: (ask: LineAsk) => LineAsk) =>
    setAsks((all) => (all[id] ? { ...all, [id]: change(all[id]) } : all));

  const lines = {
    asks,
    write: (id: string, about: string, words: string) => setAsks((all) => ({ ...all, [id]: { text: words, about } })),
    /** Another question can follow the one that was sent. */
    again: (id: string) => setAsk(id, ({ sent, ...rest }) => (sent ? { ...rest, text: "" } : rest)),
    send: async (id: string) => {
      const words = asks[id]?.text ?? "";
      if (!words.trim()) return;
      setAsk(id, (now) => ({ ...now, error: undefined }));
      const { saved, why } = await ask(words, id);
      setAsk(id, (now) => {
        if (!saved) return { ...now, error: why };
        return sameWords(now.text, words) ? { about: now.about, text: "", sent: true } : { ...now, error: undefined };
      });
    },
  };

  const talk = async () => {
    if (!draft.trim()) return;
    const words = draft;
    fail("talk");
    const { saved, why } = await ask(words);
    if (saved) setDraft((now) => (sameWords(now, words) ? "" : now));
    fail("talk", why);
  };

  const askDate = async () => {
    fail("date");
    const { why } = await ask(text.w.expM);
    fail("date", why);
  };

  return { signing, setSigning, declining, setDeclining, draft, setDraft, failed, approve, decline, lines, talk, askDate };
}
