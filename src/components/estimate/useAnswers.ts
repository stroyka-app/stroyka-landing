"use client";

import { useEffect, useState } from "react";
import { says } from "@/lib/estimate/paper";
import { nameToSign } from "@/lib/estimate/person";
import type { View } from "@/lib/estimate/schema";
import { isTaken, lineOf, settle, type Place, type Verdict } from "@/lib/estimate/settle";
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
}

/** Words whose form is gone and that are not in the message field: why, and what they say. */
export interface Aside {
  why: "unconfirmed" | "wait";
  words: string;
}

const NOT_NOW: Declining = { reason: null, words: "" };
const add = (draft: string, more: string) => (says(draft) ? `${draft}\n${more}` : more);
const linePlace = (id: string): Place => `line:${id}`;

type Page = Pick<ReturnType<typeof useEstimate>, "busy" | "calls" | "answer" | "drop" | "check">;

/**
 * What the client is writing, and sending it. It lives here, above the panels and the lines, so that
 * closing or folding one never loses a word. What becomes of the words is decided in settle.ts; this
 * hook asks it for every place after every change, and does what it says.
 */
export function useAnswers(view: View, text: Text, { busy, calls, answer, drop, check }: Page) {
  const { state, version } = view;
  const [signing, setSigning] = useState<Signing>({
    name: nameToSign(view.snapshot.client.name), lines: [], typed: false, words: "", withWords: false,
  });
  const [declining, setDeclining] = useState<Declining>(NOT_NOW);
  const [asks, setAsks] = useState<Record<string, LineAsk>>({});
  const [draft, setDraft] = useState("");
  /** Words that came to the message field from another place, and did not go out. */
  const [moved, setMoved] = useState(false);
  const [failed, setFailed] = useState<Partial<Record<Place, string>>>({});

  const [last, setLast] = useState({ state, version });
  if (last.state !== state || last.version !== version) {
    setLast({ state, version });
    setFailed({ ...failed, sign: undefined, no: undefined, date: undefined });
    // The name stays; a signature belongs to the version it was drawn for.
    if (last.version !== version) setSigning({ ...signing, lines: [] });
  }

  const written: [Place, string][] = [
    // First: once its message is settled, words from elsewhere can come in.
    ["talk", draft],
    ["sign", signing.words],
    ["no", declining.words],
    ["date", calls.date?.words ?? ""],
    ...Object.entries(asks).map(([id, ask]): [Place, string] => [linePlace(id), ask.text]),
  ];
  const fieldTaken = isTaken(draft, calls.talk, view);
  const verdicts = written.map(([place, words]) => ({
    place,
    words,
    verdict: settle({ place, words, call: calls[place], now: view, fieldTaken }),
  }));
  const asWritten = (place: Place, words: string) => {
    const line = lineOf(place);
    return line === undefined ? words : fill(text.w.about, { x: asks[line]?.about ?? "" }) + words;
  };

  const empty = (place: Place, stored: boolean) => {
    const line = lineOf(place);
    if (place === "talk") write("");
    if (place === "sign") setSigning((now) => ({ ...now, words: "" }));
    if (place === "no") setDeclining(NOT_NOW);
    if (line !== undefined) setAsk(line, ({ about }) => ({ about, text: "", sent: stored }));
  };

  const carryOut = (place: Place, words: string, verdict: Verdict) => {
    const call = calls[place];
    if (verdict.words !== "keep" && (words || verdict.stored)) empty(place, verdict.stored);
    // What was told about it is no longer true. A refusal stays: it says why.
    if (verdict.words !== "keep" || (call?.fate === "unknown" && verdict.id === "drop")) fail(place);
    if (verdict.words === "move") {
      setDraft((now) => add(now, asWritten(place, words)));
      setMoved(true);
    }
    if (call && verdict.id === "drop") drop(place, call.id);
    if (call && verdict.tell === "check") void check(place, call.id);
  };
  // After every change, and without a list of what it depends on: a verdict carried out is not given
  // again, so this comes to rest by itself.
  useEffect(() => verdicts.forEach(({ place, words, verdict }) => carryOut(place, words, verdict)));

  const asides = verdicts.flatMap(({ place, words, verdict: { tell } }): Aside[] =>
    tell === "unconfirmed" || (tell === "wait" && !busy) ? [{ why: tell, words: asWritten(place, words) }] : [],
  );

  const fail = (place: Place, why?: string) =>
    setFailed((all) => (all[place] === why ? all : { ...all, [place]: why }));
  /** Nothing to say when the page itself has changed: it shows what the server says. */
  const problem = ({ reply, now }: Sent) =>
    now && (now.version !== version || now.state !== state) ? undefined : text.why(reply);
  const whyNot = ({ reply, stored }: Sent) => (stored ? undefined : text.why(reply));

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
    void answer(content, "sign", (sent) => fail("sign", problem(sent)));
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
    void answer(content, "no", (sent) => fail("no", problem(sent)));
  };

  const setAsk = (id: string, change: (ask: LineAsk) => LineAsk) =>
    setAsks((all) => (all[id] ? { ...all, [id]: change(all[id]) } : all));

  const lines = {
    asks,
    failed: (id: string) => failed[linePlace(id)],
    write: (id: string, about: string, words: string) => {
      setAsks((all) => ({ ...all, [id]: { text: words, about } }));
      fail(linePlace(id));
    },
    /** Another question can follow the one that was sent. */
    again: (id: string) => setAsk(id, ({ sent, ...rest }) => (sent ? { ...rest, text: "" } : rest)),
    send: (id: string) => {
      const words = asks[id]?.text ?? "";
      if (!says(words)) return;
      const place = linePlace(id);
      fail(place);
      void answer({ do: "ask", version, text: words, line: id }, place, (sent) => fail(place, whyNot(sent)));
    },
  };

  const write = (words: string) => {
    setDraft(words);
    if (!says(words)) setMoved(false);
  };

  const talk = () => {
    if (!says(draft)) return;
    fail("talk");
    void answer({ do: "ask", version, text: draft }, "talk", (sent) => fail("talk", whyNot(sent)));
  };

  const askDate = () => {
    fail("date");
    void answer({ do: "ask", version, text: text.w.expM }, "date", (sent) => fail("date", whyNot(sent)));
  };

  return {
    signing, setSigning, declining, setDeclining, draft, write, failed, approve, decline, lines, talk, askDate, asides,
    /** Not once it was sent and nobody knows what became of it. */
    moved: moved && !fieldTaken,
  };
}
