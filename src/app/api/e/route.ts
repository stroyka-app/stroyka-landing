import { askDoor, visitorOf } from "@/lib/estimate/door";
import { isCode } from "@/lib/estimate/path";
import { callSchema, type Reply } from "@/lib/estimate/schema";

// POST /api/e: the only address the client's page talks to. Same site only, JSON only, 64 KB.
// Nothing here logs the body: it holds the link's code and what the client wrote.

export const dynamic = "force-dynamic";
/** The door has 10 seconds; the rest is for reading and answering. */
export const maxDuration = 15;

const MAX_BYTES = 64 * 1024;

const STATUS: Record<Reply["reply"], number> = {
  ok: 200,
  changed: 200,
  already: 200,
  bad_input: 400,
  gone: 404,
  slow_down: 429,
  unavailable: 503,
};

function answer(reply: Reply, status = STATUS[reply.reply]): Response {
  return Response.json(reply, {
    status,
    headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer" },
  });
}

/** Browsers of today say where a request comes from; for older ones the Origin has to be ours. */
function sameSite(request: Request): boolean {
  const from = request.headers.get("sec-fetch-site");
  if (from) return from === "same-origin";
  try {
    return new URL(request.headers.get("origin") ?? "").host === request.headers.get("host");
  } catch {
    return false;
  }
}

/** The body as JSON; undefined when it is too large or not JSON. Counted while it is read. */
async function readJson(request: Request): Promise<unknown> {
  if (!request.body) return undefined;
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = request.body.getReader();
  for (let part = await reader.read(); !part.done; part = await reader.read()) {
    size += part.value.byteLength;
    if (size > MAX_BYTES) {
      await reader.cancel();
      return undefined;
    }
    chunks.push(part.value);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    return undefined;
  }
}

export async function POST(request: Request): Promise<Response> {
  if (!sameSite(request)) return answer({ reply: "bad_input" }, 403);
  if (!/^application\/json\s*(;|$)/i.test(request.headers.get("content-type") ?? "")) {
    return answer({ reply: "bad_input" }, 415);
  }
  try {
    const body = await readJson(request);
    // A code of the wrong shape gets the answer of an unknown one.
    if (typeof body === "object" && body !== null && !isCode((body as { code?: unknown }).code)) {
      return answer({ reply: "gone" });
    }
    const call = callSchema.safeParse(body);
    if (!call.success) return answer({ reply: "bad_input" });
    return answer(await askDoor(call.data, visitorOf(request.headers)));
  } catch (err) {
    // The connection broke while the body was read.
    console.error("[estimate] request:", err instanceof Error ? err.name : "failed");
    return answer({ reply: "unavailable" });
  }
}
