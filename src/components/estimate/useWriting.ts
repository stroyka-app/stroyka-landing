"use client";

import { useEffect, useState } from "react";
import { keyboard, watchKeyboard } from "./keyboard";

/**
 * He is writing on the page itself with the phone's own keyboard: it is open, and one of the page's
 * fields has the focus. Both, so that the two buttons are never away by mistake: Android can close its
 * keyboard and leave the focus in the field.
 */
export function useWriting(): boolean {
  const [writing, setWriting] = useState(false);
  useEffect(() => {
    const check = () => setWriting(keyboard().open && !!document.activeElement?.matches(".page textarea, .page input"));
    const stop = watchKeyboard(check);
    document.addEventListener("focusin", check);
    document.addEventListener("focusout", check);
    return () => {
      stop();
      document.removeEventListener("focusin", check);
      document.removeEventListener("focusout", check);
    };
  }, []);
  return writing;
}
