"use client";

import { useEffect, useState } from "react";

/**
 * The time zone to show a moment in: the reader's own (undefined). The server does not know it, so
 * the first render is in UTC. `fixed`: always UTC.
 */
export function useZone(fixed = false): string | undefined {
  const [zone, setZone] = useState<string | undefined>("UTC");
  useEffect(() => setZone(fixed ? "UTC" : undefined), [fixed]);
  return zone;
}
