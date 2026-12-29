"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { lengthOf, says } from "@/lib/estimate/paper";
import { fill } from "@/lib/estimate/words";
import { Icon } from "./Icon";
import { Pull } from "./Pull";

/** useLayoutEffect has nothing to measure on the server and would only warn there. */
const useMeasure = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** As much as the door takes. Nothing is cut here: the person is told instead. */
const WORDS_MAX = 1000;

interface Props {
  label: string;
  sendLabel: string;
  value: string;
  onChange: (text: string) => void;
  onSend: () => void;
  busy: boolean;
  error?: string;
  /** Something to know about these words while there is no error. */
  note?: string;
  /** The sentence for too many words; {n} is how many there are. */
  tooLong: string;
  /** Opened by a tap: the keyboard goes straight in. */
  focus?: boolean;
}

/** A field that grows with its text, and the round send button. */
export function Write({ label, sendLabel, value, onChange, onSend, busy, error, note, tooLong, focus }: Props) {
  const size = lengthOf(value);
  const over = size > WORDS_MAX;
  const ref = useRef<HTMLTextAreaElement>(null);
  useMeasure(() => {
    const field = ref.current;
    if (!field) return;
    field.style.height = "auto";
    field.style.height = `${field.scrollHeight}px`;
  }, [value]);
  useEffect(() => {
    if (focus) ref.current?.focus({ preventScroll: true });
  }, [focus]);
  return (
    <>
      <div className="write">
        <textarea
          ref={ref}
          rows={1}
          value={value}
          placeholder={label}
          aria-label={label}
          onChange={(e) => onChange(e.target.value)}
        />
        <Pull className="send" label={sendLabel} disabled={over || !says(value)} busy={busy} onClick={() => !busy && onSend()}>
          <Icon name="up" />
        </Pull>
      </div>
      {note && !error && (
        <p className="aside" role="status">
          {note}
        </p>
      )}
      {over && (
        <p className="err" role="status">
          {fill(tooLong, { n: String(size) })}
        </p>
      )}
      {error && (
        <p className="err" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
