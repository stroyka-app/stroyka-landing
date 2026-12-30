"use client";

import { useEffect, useRef } from "react";
import { isLooking } from "@/lib/estimate/look";
import { send } from "@/lib/estimate/send";

const SEEN_AFTER_MS = 2000;

/**
 * Tells the contractor that this version was opened, once it has been on screen for two seconds.
 * A tab in the background does not count, nor does a page the browser prepares in advance, nor the
 * contractor's own look (look.ts). That is asked here once more: a look that is loaded again stands for
 * a moment as an ordinary page, until its own one comes.
 */
export function useSeen(code: string, version: number, off: boolean) {
  const told = useRef(0);
  useEffect(() => {
    if (off || isLooking()) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tell = async () => {
      if (told.current >= version) return;
      const before = told.current;
      told.current = version;
      const { reply } = await send(code, { do: "seen", version });
      // Not known whether it arrived: tried again when the page is next looked at.
      if ((reply === "unavailable" || reply === "no_connection") && told.current === version) told.current = before;
    };
    const look = () => {
      clearTimeout(timer);
      if (document.visibilityState === "visible") timer = setTimeout(tell, SEEN_AFTER_MS);
    };
    look();
    document.addEventListener("visibilitychange", look);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", look);
    };
  }, [code, version, off]);
}
