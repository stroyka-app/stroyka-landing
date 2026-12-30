"use client";

import { useEffect } from "react";
import { hideLook } from "@/lib/estimate/look";

/** Takes ?look=1 out of the address, whatever the page shows: the estimate, or that there is none. */
export function HideLook() {
  useEffect(hideLook, []);
  return null;
}
