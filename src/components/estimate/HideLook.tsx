"use client";

import { useEffect } from "react";
import { hideLook } from "@/lib/estimate/look";

/** The second line behind LookScript.tsx, for an address it did not read as the server did. */
export function HideLook() {
  useEffect(hideLook, []);
  return null;
}
