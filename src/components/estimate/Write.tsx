"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { Icon } from "./Icon";
import { Pull } from "./Pull";

/** useLayoutEffect has nothing to measure on the server and would only warn there. */
const useMeasure = typeof window === "undefined" ? useEffect : useLayoutEffect;

interface Props {
  label: string;
  sendLabel: string;
  value: string;
  onChange: (text: string) => void;
  onSend: () => void;
  busy: boolean;
  error?: string;
  /** Opened by a tap: the keyboard goes straight in. */
  focus?: boolean;
}

/** A field that grows with its text, and the round send button. */
export function Write({ label, sendLabel, value, onChange, onSend, busy, error, focus }: Props) {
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
          maxLength={1000}
          value={value}
          placeholder={label}
          aria-label={label}
          onChange={(e) => onChange(e.target.value)}
        />
        <Pull className="send" label={sendLabel} disabled={!value.trim()} busy={busy} onClick={() => !busy && onSend()}>
          <Icon name="up" />
        </Pull>
      </div>
      {error && (
        <p className="err" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
