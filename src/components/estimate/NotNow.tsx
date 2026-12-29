"use client";

import type { FormEvent } from "react";
import type { DeclineReason } from "@/lib/estimate/schema";
import { Pick } from "./Pick";
import { Pull } from "./Pull";
import type { Text } from "./text";

export interface Declining {
  reason: DeclineReason | null;
  words: string;
}

interface Props {
  text: Text;
  value: Declining;
  onChange: (value: Declining) => void;
  onSend: () => void;
  busy: boolean;
  error?: string;
}

/** "Not now", with a reason or without. The client can still approve afterwards. */
export function NotNow({ text: { w, say }, value, onChange, onSend, busy, error }: Props) {
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!busy) onSend();
  };
  const reasons = [["price", w.n1], ["timing", w.n2], ["someone_else", w.n3]] as const;
  return (
    <form onSubmit={submit} noValidate>
      <h2 id="panel-title">{w.nT}</h2>
      <p className="mute">{say(w.nP)}</p>
      <Pick name="reason" options={reasons} value={value.reason} onChange={(reason) => onChange({ ...value, reason })} />
      <label className="field">
        <span>{w.nM}</span>
        <textarea rows={2} maxLength={1000} value={value.words} onChange={(e) => onChange({ ...value, words: e.target.value })} />
      </label>
      <p className="err" role="alert">
        {error}
      </p>
      <div className="sub">
        <Pull type="submit" className="go" busy={busy}>
          {/* One piece: the button sets its parts apart. */}
          <span>{say(w.nB)}</span>
        </Pull>
      </div>
    </form>
  );
}
