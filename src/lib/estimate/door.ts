import { viewSchema, type Call, type Reply } from "./schema";

// The only way to an estimate: the edge function estimate-page of job-costing-app, called from this
// server with a shared secret. The browser never reaches it. Same shape as src/lib/guard.ts.

/** A dead or slow function must not hang the page. */
const TIMEOUT_MS = 10_000;

/**
 * The visitor's network address, for the function's limits. Vercel sets this header itself and a
 * caller cannot add to it (vercel.com/docs/headers/request-headers), unlike x-forwarded-for behind
 * another proxy. Absent when the site runs on our own computer: everyone is then one visitor.
 */
export function visitorOf(headers: Headers): string {
  return headers.get("x-vercel-forwarded-for")?.split(",").at(-1)?.trim() || "127.0.0.1";
}

/** Asks the door. Never throws, and never logs the code or anything the client wrote. */
export async function askDoor(call: Call, visitor: string): Promise<Reply> {
  const url = process.env.ESTIMATE_PAGE_URL;
  const secret = process.env.ESTIMATE_PAGE_SECRET;
  if (!url || !secret) {
    console.error("[estimate] ESTIMATE_PAGE_URL / ESTIMATE_PAGE_SECRET not set");
    // Our mistake, not a dead link: never "ask for a new one".
    return { reply: "unavailable" };
  }
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Estimate-Secret": secret },
      body: JSON.stringify({ ...call, visitor }),
      cache: "no-store",
      redirect: "error",
      // Covers the body too, not only the headers.
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return understand(call, res.status, await res.json());
  } catch (err) {
    console.error(`[estimate] ${call.do}:`, err instanceof Error ? err.name : "failed");
    return { reply: "unavailable" };
  }
}

function understand(call: Call, status: number, body: unknown): Reply {
  const reply = typeof body === "object" && body !== null ? (body as { reply?: unknown }).reply : undefined;
  if (reply === "gone" || reply === "slow_down" || reply === "bad_input") return { reply };
  if (reply === "ok" || reply === "changed" || reply === "already") {
    if (reply === "ok" && (call.do === "seen" || call.do === "report")) return { reply };
    const view = viewSchema.safeParse(body);
    if (view.success) return { reply, view: view.data };
  }
  console.error(`[estimate] ${call.do}: HTTP ${status}, no usable reply`);
  return { reply: "unavailable" };
}
