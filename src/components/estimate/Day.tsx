"use client";

import { useEffect, useState } from "react";
import { day, type DayStyle } from "@/lib/estimate/format";
import type { Lang } from "@/lib/estimate/schema";

/**
 * A day in the reader's own time zone. The server does not know it, so the first render is in UTC.
 * `fixed`: a day somebody named, not a moment (a yes by phone).
 */
export function Day({ at, lang, style, fixed = false }: { at?: string; lang: Lang; style?: DayStyle; fixed?: boolean }) {
  const [zone, setZone] = useState<string | undefined>("UTC");
  useEffect(() => setZone(fixed ? "UTC" : undefined), [fixed]);
  return <>{day(at, lang, style, zone)}</>;
}
