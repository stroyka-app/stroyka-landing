"use client";

import { useRef, useState, type FormEvent } from "react";
import { NAME_MAX, nameProblem } from "@/lib/estimate/person";
import { longEnough, type Stroke } from "@/lib/estimate/signature";
import { Pad } from "./Pad";
import { Pull } from "./Pull";
import { Script } from "./Script";
import type { Text } from "./text";

/** What the client has filled in. Held by the page: it outlives the panel. */
export interface Signing {
  name: string;
  lines: Stroke[];
  typed: boolean;
  words: string;
  withWords: boolean;
}

interface Props {
  text: Text;
  value: Signing;
  onChange: (value: Signing) => void;
  /** Where the button stood: the approved page grows out of it. */
  onApprove: (from: { x: number; y: number }) => void;
  busy: boolean;
  error?: string;
  /** As the contractor wrote it. */
  clientName?: string;
}

/** Approving is signing: a name, and a signature drawn or typed. */
export function Sign({ text: { w, say, plain, paper }, value, onChange, onApprove, busy, error, clientName }: Props) {
  const [bad, setBad] = useState<{ field: "name" | "signature"; why: string } | null>(null);
  const name = useRef<HTMLInputElement>(null);
  const button = useRef<HTMLDivElement>(null);
  const change = (part: Partial<Signing>) => {
    setBad(null);
    onChange({ ...value, ...part });
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const problem = nameProblem(value.name, clientName);
    if (problem) {
      setBad({ field: "name", why: problem === "empty" ? plain(w.eN) : w.eM });
      name.current?.focus();
      return;
    }
    if (!value.typed && !longEnough(value.lines)) {
      setBad({ field: "signature", why: w.eS });
      return;
    }
    const box = button.current?.getBoundingClientRect();
    onApprove(box ? { x: box.left + box.width / 2, y: box.top + box.height / 2 } : { x: 0, y: 0 });
  };

  return (
    <form onSubmit={submit} noValidate lang={paper.lang}>
      <h2 id="panel-title">{say(w.sT)}</h2>
      <p className="mute">{say(w.sP)}</p>
      <label className="field">
        <span>{w.name}</span>
        <input
          ref={name}
          value={value.name}
          maxLength={NAME_MAX}
          autoComplete="name"
          spellCheck={false}
          aria-invalid={bad?.field === "name"}
          aria-describedby="sign-problem"
          onChange={(e) => change({ name: e.target.value })}
        />
      </label>
      <div className="sigrow">
        <span>{w.sig}</span>
        {value.lines.length > 0 && !value.typed && (
          <button type="button" onClick={() => change({ lines: [] })}>
            {w.clear}
          </button>
        )}
        <button type="button" onClick={() => change({ typed: !value.typed })}>
          {value.typed ? w.draw : w.type}
        </button>
      </div>
      {value.typed ? (
        <div className="pad typed">
          <Script text={value.name.trim()} />
        </div>
      ) : (
        <Pad lines={value.lines} onChange={(lines) => change({ lines })} hint={w.hint} bad={bad?.field === "signature"} />
      )}
      <p id="sign-problem" className="err" role="alert">
        {bad?.why}
      </p>
      {value.withWords ? (
        <label className="field">
          <span>{say(w.msg)}</span>
          <textarea
            autoFocus={!value.words}
            rows={2}
            maxLength={1000}
            value={value.words}
            onChange={(e) => change({ words: e.target.value })}
          />
        </label>
      ) : (
        <button type="button" className="link" onClick={() => change({ withWords: true })}>
          {w.add}
        </button>
      )}
      <p className="err" role="alert">
        {error}
      </p>
      <div ref={button} className="sub">
        <Pull type="submit" className="go" busy={busy}>
          {say(w.go)}
        </Pull>
      </div>
    </form>
  );
}
