"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { nextView } from "@/lib/estimate/paper";
import { requestFor, type Kept } from "@/lib/estimate/request";
import type { Ask, View } from "@/lib/estimate/schema";
import { send, type Answered } from "@/lib/estimate/send";

type WithoutRequest<T> = T extends { request: string } ? Omit<T, "request"> : never;
/** An answer as a form makes it. The request id is added here. */
export type Answer = WithoutRequest<Ask>;

export interface Sent {
  /** What the door said to the answer itself. */
  reply: Answered["reply"] | "waiting";
  /** The estimate now, whatever way we learned it. Null: we could not, or it is gone. */
  now: View | null;
}

/**
 * The estimate on screen and everything that changes it. The page draws by `view.state`, and that
 * comes from the server only: "Approved" is never our own guess.
 */
export function useEstimate(code: string, first: View) {
  const [view, setView] = useState(first);
  const [gone, setGone] = useState(false);
  const [busy, setBusy] = useState<Answer["do"] | null>(null);

  const kept = useRef<Partial<Record<Answer["do"], Kept>>>({});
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

  /** Sends one answer. A second press while it is on its way does nothing. */
  const answer = useCallback(
    async (content: Answer): Promise<Sent> => {
      if (waiting.current) return { reply: "waiting", now: null };
      waiting.current = true;
      setBusy(content.do);
      try {
        const request = requestFor(kept.current[content.do] ?? null, content);
        kept.current = { ...kept.current, [content.do]: request };
        const reply = await send(code, { ...content, request: request.id });
        if (reply.reply === "unavailable" || reply.reply === "slow_down" || reply.reply === "no_connection") {
          // It may have been saved all the same: ask, and draw what is there.
          const now = await read();
          // Not known even now: the id is kept, so sending the same again cannot save it twice. A
          // question we can look up is settled: asked again, it is another question. An approval or
          // a "not now" keeps its id: the door answers a second one by itself.
          if (now && content.do === "ask") kept.current = { ...kept.current, ask: undefined };
          return { reply: reply.reply, now };
        }
        kept.current = { ...kept.current, [content.do]: undefined };
        settled.current = ++turn.current;
        if (reply.reply === "gone") setGone(true);
        if (!("view" in reply) || !reply.view) return { reply: reply.reply, now: null };
        show(reply.view);
        return { reply: reply.reply, now: reply.view };
      } finally {
        waiting.current = false;
        setBusy(null);
      }
    },
    [code, read, show],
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
