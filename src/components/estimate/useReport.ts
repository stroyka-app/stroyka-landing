"use client";

import { useState } from "react";
import { isEmail } from "@/lib/estimate/person";
import type { ReportReason } from "@/lib/estimate/schema";
import { send } from "@/lib/estimate/send";
import type { Text } from "./text";

export interface Reporting {
  reason: ReportReason | null;
  words: string;
  email: string;
}

const EMPTY: Reporting = { reason: null, words: "", email: "" };
const same = (a: Reporting, b: Reporting) => a.reason === b.reason && a.words === b.words && a.email === b.email;

/** "Report a problem". Held by the page, so that closing the panel loses neither words nor errors. */
export function useReport(code: string, text: Text) {
  const { w, why } = text;
  const [value, setValue] = useState(EMPTY);
  const [state, setState] = useState<"open" | "busy" | "done">("open");
  const [error, setError] = useState<{ email: boolean; why: string }>();

  /** Resolves to false when the email address stops it. */
  const submit = async (): Promise<boolean> => {
    if (state === "busy") return true;
    const email = value.email.trim();
    if (email && !isEmail(email)) {
      setError({ email: true, why: w.eMail });
      return false;
    }
    setError(undefined);
    setState("busy");
    const { reply } = await send(code, {
      do: "report",
      reason: value.reason ?? "other",
      ...(value.words.trim() ? { words: value.words } : {}),
      ...(email ? { email } : {}),
    });
    if (reply === "ok") {
      setState("done");
      // Written on while it was on its way: that part has not been sent.
      setValue((now) => (same(now, value) ? EMPTY : now));
    } else {
      setState("open");
      setError({ email: false, why: why(reply) });
    }
    return true;
  };

  return {
    value,
    state,
    error,
    submit,
    /** Something is left to send after a report went out. */
    more: !same(value, EMPTY),
    change: (part: Partial<Reporting>) => {
      if (error?.email) setError(undefined);
      setValue((now) => ({ ...now, ...part }));
    },
    /** Opened again after a report was sent: a new one. */
    again: () => state === "done" && setState("open"),
  };
}
