"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { clean, nextView } from "@/lib/estimate/paper";
import { requestFor, type Kept } from "@/lib/estimate/request";
import type { Ask, View } from "@/lib/estimate/schema";
import { send, type Answered } from "@/lib/estimate/send";
import { isStored, type Call, type Place } from "@/lib/estimate/settle";

type WithoutRequest<T> = T extends { request: string } ? Omit<T, "request"> : never;
/** An answer as a form makes it. The request id is added here. */
export type Answer = WithoutRequest<Ask>;

export interface Sent {
  /** What the door said to the answer itself. */
  reply: Answered["reply"];
  /** The words that came with it are stored. */
  stored: boolean;
  /** The estimate now, whatever way we learned it. Null: we could not, or it is gone. */
  now: View | null;
}

type Calls = Partial<Record<Place, Call & Kept>>;

/**
 * What makes it the same answer. For a question the words and the line, as the door compares them:
 * sent again after a new version came, it is still the same question.
 */
const contentOf = (a: Answer) => (a.do === "ask" ? { do: a.do, text: clean(a.text), line: a.line } : a);

const UNKNOWN: readonly Answered["reply"][] = ["unavailable", "slow_down", "no_connection"];

/**
 * The estimate on screen and everything that changes it. The page draws by `view.state`, and that
 * comes from the server only: "Approved" is never our own guess. What becomes of the words that were
 * sent is decided in settle.ts, from `calls`.
 */
export function useEstimate(code: string, first: View) {
  const [view, setView] = useState(first);
  const [gone, setGone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [calls, setCalls] = useState<Calls>({});

  // The same as `calls`, for an answer that comes back after the page was drawn anew.
  const latest = useRef<Calls>({});
  const waiting = useRef(false);
  const checking = useRef<ReadonlySet<string>>(new Set());
  // A read that set out before an answer came back would show the page as it was before it.
  const turn = useRef(0);
  const settled = useRef(0);

  const keep = useCallback((next: Calls) => {
    latest.current = next;
    setCalls(next);
  }, []);

  /** Changes the call from this place, unless it is another one by now or was given up. */
  const mark = useCallback(
    (place: Place, id: string, part: Partial<Call>) => {
      const call = latest.current[place];
      if (call?.id === id) keep({ ...latest.current, [place]: { ...call, ...part } });
    },
    [keep],
  );

  /** This answer is settled: whatever is sent from the place next is another one. */
  const drop = useCallback(
    (place: Place, id: string) => {
      if (latest.current[place]?.id === id) keep({ ...latest.current, [place]: undefined });
    },
    [keep],
  );

  const show = useCallback((now: View) => setView((old) => nextView(old, now)), []);

  const read = useCallback(async (): Promise<View | null> => {
    const mine = ++turn.current;
    const reply = await send(code, { do: "read" });
    if (mine < settled.current) return null;
    settled.current = mine;
    if (reply.reply === "gone") setGone(true);
    if (!("view" in reply) || !reply.view) return null;
    show(reply.view);
    return reply.view;
  }, [code, show]);

  /** One more look at the server for a call whose place is gone. */
  const check = useCallback(
    async (place: Place, id: string): Promise<void> => {
      if (checking.current.has(id)) return;
      checking.current = new Set([...checking.current, id]);
      await read();
      mark(place, id, { checked: true });
    },
    [mark, read],
  );

  /** Sends one answer. A second press while one is on its way does nothing. */
  const answer = useCallback(
    async (content: Answer, place: Place, done: (sent: Sent) => void): Promise<void> => {
      if (waiting.current) return;
      waiting.current = true;
      setBusy(true);
      const last = latest.current[place];
      const request = requestFor(last ?? null, contentOf(content));
      const call: Call & Kept = {
        ...request,
        words: content.do === "ask" ? content.text : (content.words ?? ""),
        before: last?.id === request.id ? last.before : view,
        fate: "running",
      };
      keep({ ...latest.current, [place]: call });

      const { reply, ...rest } = await send(code, { ...content, request: call.id });
      const unknown = UNKNOWN.includes(reply);
      let now: View | null = null;
      if (unknown) {
        // It may have been stored all the same: ask, and draw what is there.
        now = await read();
      } else {
        settled.current = ++turn.current;
        if (reply === "gone") setGone(true);
        now = "view" in rest && rest.view ? rest.view : null;
        if (now) show(now);
      }
      // All of this in one go: nobody sees the answer settled and its words still unsettled.
      const ended: Call = { ...call, fate: unknown ? "unknown" : reply === "ok" ? "answered" : "refused", checked: now !== null };
      // Given up while it was running: it was seen in the thread.
      const stored = latest.current[place]?.id !== call.id || isStored(place, ended, now ?? view);
      mark(place, call.id, ended);
      waiting.current = false;
      setBusy(false);
      done({ reply, stored, now });
    },
    [code, keep, mark, read, show, view],
  );

  // Back on this tab, by a tap or by the browser's Back: it may have been answered elsewhere.
  useEffect(() => {
    const onReturn = () => {
      if (document.visibilityState === "visible" && !waiting.current) void read();
    };
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) onReturn();
    };
    document.addEventListener("visibilitychange", onReturn);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      document.removeEventListener("visibilitychange", onReturn);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [read]);

  return { view, gone, busy, calls, answer, drop, check };
}
