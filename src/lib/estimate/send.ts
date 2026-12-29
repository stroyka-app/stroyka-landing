import type { Ask, Reply } from "./schema";

/** The door's replies, and one of our own: nothing came back, so it is the connection. */
export type Answered = Reply | { reply: "no_connection" };

/** The site's own limit is 10 seconds; this is for a phone that lost its connection. */
const TIMEOUT_MS = 13_000;

const REPLIES = ["ok", "changed", "already", "gone", "slow_down", "bad_input", "unavailable"];

function parse(body: string): unknown {
  try {
    return JSON.parse(body);
  } catch {
    return undefined;
  }
}

/**
 * POST /api/e. Never throws. "no_connection" (nothing came back in time) and "unavailable" (our site
 * or the door failed) both mean: it is not known whether anything was saved. No referrer.
 */
export async function send(code: string, ask: Ask): Promise<Answered> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), TIMEOUT_MS);
  try {
    const res = await fetch("/api/e", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...ask, code }),
      // A Vercel preview lets only its login cookie through. /api/e itself never looks at cookies.
      credentials: "same-origin",
      cache: "no-store",
      referrerPolicy: "no-referrer",
      signal: stop.signal,
    });
    const body = await res.text();
    const reply = parse(body);
    const known =
      typeof reply === "object" && reply !== null && REPLIES.includes((reply as { reply?: string }).reply ?? "");
    return known ? (reply as Reply) : { reply: "unavailable" };
  } catch {
    return { reply: "no_connection" };
  } finally {
    clearTimeout(timer);
  }
}
