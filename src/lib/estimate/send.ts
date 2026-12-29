import type { Ask, Reply } from "./schema";

/** The site's own limit is 10 seconds; this is for a phone that lost its connection. */
const TIMEOUT_MS = 13_000;

const REPLIES = ["ok", "changed", "already", "gone", "slow_down", "bad_input", "unavailable"];

/**
 * POST /api/e. Never throws: no connection, no answer in time and a broken answer are all
 * "unavailable", which means "it is not known whether anything was saved". No cookies, no referrer.
 */
export async function send(code: string, ask: Ask): Promise<Reply> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), TIMEOUT_MS);
  try {
    const res = await fetch("/api/e", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...ask, code }),
      credentials: "omit",
      cache: "no-store",
      referrerPolicy: "no-referrer",
      signal: stop.signal,
    });
    const reply: unknown = await res.json();
    const known =
      typeof reply === "object" && reply !== null && REPLIES.includes((reply as { reply?: string }).reply ?? "");
    return known ? (reply as Reply) : { reply: "unavailable" };
  } catch {
    return { reply: "unavailable" };
  } finally {
    clearTimeout(timer);
  }
}
