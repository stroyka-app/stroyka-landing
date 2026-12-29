"use client";

import { useRef, type FormEvent } from "react";
import { Pick } from "./Pick";
import { Pull } from "./Pull";
import type { Text } from "./text";
import type { useReport } from "./useReport";

interface Props {
  text: Text;
  report: ReturnType<typeof useReport>;
  onDone: () => void;
}

/** "Report a problem": goes to us, the contractor does not see it. */
export function Report({ text: { w, say }, report, onDone }: Props) {
  const { value, state, error, change } = report;
  const mail = useRef<HTMLInputElement>(null);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!(await report.submit())) mail.current?.focus();
  };

  if (state === "done" && !report.more) {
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
      <Pick name="report" options={reasons} value={value.reason} onChange={(reason) => change({ reason })} />
      <label className="field">
        <span>{w.rM}</span>
        <textarea rows={2} maxLength={1000} value={value.words} onChange={(e) => change({ words: e.target.value })} />
      </label>
      <label className="field">
        <span>{w.rE}</span>
        <input
          ref={mail}
          type="email"
          autoComplete="email"
          maxLength={254}
          value={value.email}
          aria-invalid={error?.email ?? false}
          aria-describedby="report-problem"
          onChange={(e) => change({ email: e.target.value })}
        />
      </label>
      <p id="report-problem" className="err" role="alert">
        {error?.why}
      </p>
      {state === "done" && (
        <p className="mute" role="status">
          {w.rD}
        </p>
      )}
      <div className="sub">
        {/* An empty report tells us nothing. */}
        <Pull type="submit" className="go" disabled={!value.reason && !value.words.trim()} busy={state === "busy"}>
          {w.rB}
        </Pull>
      </div>
    </form>
  );
}
