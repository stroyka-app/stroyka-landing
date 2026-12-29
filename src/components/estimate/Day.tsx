"use client";

import { day, type DayStyle } from "@/lib/estimate/format";
import type { Lang } from "@/lib/estimate/schema";
import { useZone } from "./useZone";

/**
 * A day in the reader's own time zone.
 * `fixed`: a day somebody named, not a moment (a yes by phone).
 */
export function Day({ at, lang, style, fixed = false }: { at?: string; lang: Lang; style?: DayStyle; fixed?: boolean }) {
  const zone = useZone(fixed);
  return <>{day(at, lang, style, zone)}</>;
}
