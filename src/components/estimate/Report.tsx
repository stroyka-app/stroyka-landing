"use client";

import { useRef, useState, type FormEvent } from "react";
import { isEmail } from "@/lib/estimate/person";
import type { ReportReason } from "@/lib/estimate/schema";
import { send } from "@/lib/estimate/send";
import { Pick } from "./Pick";
import { Pull } from "./Pull";
import type { Text } from "./text";

/** "Report a problem": goes to us, the contractor does not see it. */
export function Report({ code, text: { w, say }, onDone }: { code: string; text: Text; onDone: () => void }) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [words, setWords] = useState("");
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"open" | "busy" | "done">("open");
  const [error, setError] = useState<{ email: boolean; why: string } | null>(null);
  const mail = useRef<HTMLInputElement>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (state !== "open") return;
    if (email.trim() && !isEmail(email.trim())) {
      setError({ email: true, why: w.eMail });
      mail.current?.focus();
      return;
    }
    setError(null);
    setState("busy");
    const { reply } = await send(code, {
      do: "report",
      reason: reason ?? "other",
      ...(words.trim() ? { words } : {}),
      ...(email.trim() ? { email: email.trim() } : {}),
    });
    setState(reply === "ok" ? "done" : "open");
    if (reply !== "ok") setError({ email: false, why: reply === "slow_down" ? w.slow : w.notSent });
  };

  if (state === "done") {
    return (
      <div>
        <h2 id="panel-title">{w.rT}</h2>
        <p className="mute" role="status">
          {w.rD}
        </p>
        <div className="sub">
          <Pull className="go" onClick={onDone}>
            {w.close}
          </Pull>
        </div>
      </div>
    );
  }
  const reasons = [
    ["unknown_company", w.r1],
    ["asks_for_money", w.r2],
    ["impersonation", w.r3],
    ["other", w.r4],
  ] as const;
  return (
    <form onSubmit={submit} noValidate>
      <h2 id="panel-title">{w.rT}</h2>
      <p className="mute">{say(w.rP)}</p>
      <Pick name="report" options={reasons} value={reason} onChange={setReason} />
      <label className="field">
        <span>{w.rM}</span>
        <textarea rows={2} maxLength={1000} value={words} onChange={(e) => setWords(e.target.value)} />
      </label>
      <label className="field">
        <span>{w.rE}</span>
        <input
          ref={mail}
          type="email"
          autoComplete="email"
          maxLength={254}
          value={email}
          aria-invalid={error?.email ?? false}
          aria-describedby="report-problem"
          onChange={(e) => {
            setEmail(e.target.value);
            setError(null);
          }}
        />
      </label>
      <p id="report-problem" className="err" role="alert">
        {error?.why}
      </p>
      <div className="sub">
        {/* An empty report tells us nothing. */}
        <Pull type="submit" className="go" disabled={!reason && !words.trim()} busy={state === "busy"}>
          {w.rB}
        </Pull>
      </div>
    </form>
  );
}
