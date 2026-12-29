"use client";

import type { ReactNode } from "react";
import type { View } from "@/lib/estimate/schema";
import { untilApproval } from "@/lib/estimate/thread";
import { Day } from "./Day";
import { textOf } from "./text";
import { useZone } from "./useZone";

interface Props {
  view: View;
  /** The part of the copy before the messages. */
  before: ReactNode;
  footer: ReactNode;
}

/**
 * The end of the copy: the messages up to the approval, and the footer. Whatever comes last holds the
 * footer (.last), so that paper never has a page with the footer alone.
 */
export function CopyEnd({ view, before, footer }: Props) {
  const zone = useZone();
  const { w, say, lang } = textOf(view);
  const messages = untilApproval(view, zone);
  if (messages.length === 0) {
    return (
      <div className="last">
        {before}
        {footer}
      </div>
    );
  }
  const shown = messages.map((m, i) => (
    <div key={i} className="m">
      <p className="who">
        <bdi>{m.from === "client" ? view.snapshot.client.name || w.you : view.company.name}</bdi>
        {m.at && (
          <>
            , <Day at={m.at} lang={lang} style="copy" />
          </>
        )}
      </p>
      <p>
        {m.line && say(w.about, { x: m.line })}
        <bdi>{m.text}</bdi>
      </p>
    </div>
  ));
  // The heading keeps to the first message, the footer to the last one.
  const first = (
    <>
      <h2 className="k">{w.msgs}</h2>
      {shown[0]}
    </>
  );
  const only = shown.length === 1;
  return (
    <>
      {before}
      <section className="thread">
        {!only && <div className="first">{first}</div>}
        {shown.slice(1, -1)}
        <div className="last">
          {only ? first : shown[shown.length - 1]}
          {footer}
        </div>
      </section>
    </>
  );
}
