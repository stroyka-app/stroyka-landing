import { cache } from "react";
import { headers } from "next/headers";
import { askDoor, visitorOf } from "./door";
import { isCode } from "./path";
import type { Lang, View } from "./schema";

export type Read =
  | { kind: "estimate"; view: View; lang: Lang }
  | { kind: "gone" | "failed"; lang: Lang };

/** The visitor's own language, for the two pages that know no estimate. */
function browserLang(accept: string | null): Lang {
  const first = (accept ?? "").split(",").map((l) => l.trim().slice(0, 2).toLowerCase());
  return (first.find((l) => l === "en" || l === "ru" || l === "es") as Lang | undefined) ?? "en";
}

/**
 * The estimate for a page being rendered. Reading changes nothing, so a robot, a prefetch or a HEAD
 * may do it. cache(): the layout, the metadata and the page of one request share one call.
 */
export const readEstimate = cache(async (code: string): Promise<Read> => {
  const h = await headers();
  const lang = browserLang(h.get("accept-language"));
  if (!isCode(code)) return { kind: "gone", lang };
  const reply = await askDoor({ do: "read", code }, visitorOf(h));
  if (reply.reply === "gone") return { kind: "gone", lang };
  if (!("view" in reply) || !reply.view) return { kind: "failed", lang };
  return { kind: "estimate", view: reply.view, lang: reply.view.snapshot.reads };
});
