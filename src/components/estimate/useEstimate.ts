"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { nextView, clean, wasSaid } from "@/lib/estimate/paper";
import { requestFor, type Kept } from "@/lib/estimate/request";
import type { Ask, View } from "@/lib/estimate/schema";
import { send, type Answered } from "@/lib/estimate/send";

type WithoutRequest<T> = T extends { request: string } ? Omit<T, "request"> : never;
/** An answer as a form makes it. The request id is added here. */
export type Answer = WithoutRequest<Ask>;

/** Where on the page an answer is written. Each place looks after its own retries. */
export type Place = "sign" | "no" | "talk" | "date" | `line:${string}`;

export interface Sent {
  /** What the door said to the answer itself. */
  reply: Answered["reply"];
  /** The words that came with it are stored. */
  saved: boolean;
  /** The estimate now, whatever way we learned it. Null: we could not, or it is gone. */
  now: View | null;
}

/** An answer whose fate is not known, and the estimate as it was before the first try. */
interface Pending extends Kept {
  old: View;
}

/**
 * What makes it the same answer. For a question the words and the line, as the door compares them:
 * sent again after a new version came, it is still the same question.
 */
const contentOf = (a: Answer) => (a.do === "ask" ? { do: a.do, text: clean(a.text), line: a.line } : a);

/**
 * The estimate on screen and everything that changes it. The page draws by `view.state`, and that
 * comes from the server only: "Approved" is never our own guess.
 */
export function useEstimate(code: string, first: View) {
  const [view, setView] = useState(first);
  const [gone, setGone] = useState(false);
  const [busy, setBusy] = useState<Place | null>(null);

  const kept = useRef<Partial<Record<Place, Pending>>>({});
  const waiting = useRef(false);
  // A read that set out before an answer came back would show the page as it was before it.
  const turn = useRef(0);
  const settled = useRef(0);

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

  /**
   * Sends one answer. A second press while one is on its way does nothing. `done` runs together with
   * the end of `busy`: nobody sees the answer settled and its words still unsettled.
   */
  const answer = useCallback(
    async (content: Answer, place: Place, done: (sent: Sent) => void): Promise<void> => {
      if (waiting.current) return;
      waiting.current = true;
      setBusy(place);
      const before = kept.current[place];
      const request = requestFor(before ?? null, contentOf(content));
      const old = before && before.id === request.id ? before.old : view;
      kept.current = { ...kept.current, [place]: { ...request, old } };
      const words = content.do === "ask" ? content.text : (content.words ?? "");
      const line = content.do === "ask" ? content.line : undefined;

      const { reply, ...rest } = await send(code, { ...content, request: request.id });
      const unknown = reply === "unavailable" || reply === "slow_down" || reply === "no_connection";
      let now: View | null = null;
      if (unknown) {
        // It may have been saved all the same: ask, and draw what is there.
        now = await read();
      } else {
        settled.current = ++turn.current;
        if (reply === "gone") setGone(true);
        now = "view" in rest && rest.view ? rest.view : null;
        if (now) show(now);
      }
      const saved = reply === "ok" || (!!now && wasSaid(old, now, words, line));
      // A read without the question proves nothing: the call may still be running. The id goes when
      // the door has answered or the question is there; other words get another one by themselves.
      if (!unknown || saved) kept.current = { ...kept.current, [place]: undefined };
      waiting.current = false;
      setBusy(null);
      done({ reply, saved, now });
    },
    [code, read, show, view],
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

  return { view, gone, busy, answer };
}
