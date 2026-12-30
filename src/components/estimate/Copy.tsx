"use client";

import type { ReactNode } from "react";
import { day, money } from "@/lib/estimate/format";
import { paperOf } from "@/lib/estimate/paper";
import type { View } from "@/lib/estimate/schema";
import { inkOf, type InkShape } from "@/lib/estimate/signature";
import { WORDS } from "@/lib/estimate/words";
import { CopyEnd } from "./CopyEnd";
import { Day } from "./Day";
import { joined } from "./joined";
import { Parts } from "./Parts";

function Fact({ label, value, below }: { label: string; value: ReactNode; below?: string }) {
  return (
    <div>
      <div className="k">{label}</div>
      <b>
        <bdi>{value}</bdi>
      </b>
      {below && <span>{below}</span>}
    </div>
  );
}

function Drawn({ ink }: { ink: InkShape }) {
  return (
    <svg className="drawn" viewBox={ink.box} preserveAspectRatio="xMaxYMid meet" aria-hidden="true">
      {ink.paths.map((d, i) => (
        <path key={i} d={d} />
      ))}
    </svg>
  );
}

/**
 * The copy to keep, set like our invoices: the estimate, then the messages up to the approval.
 * "use client", so that only data crosses to the browser: parts made on the server and handed to CopyEnd
 * came as rows of their own, and when one came late React lost its place and drew the sheet anew (418).
 */
export function Copy({ view }: { view: View }) {
  const { snapshot: s, company, answer, state } = view;
  const paper = paperOf(s);
  const w = WORDS[paper.lang];
  const amount = (v: number) => money(v, s.currency, paper.lang, true);
  const prices = paper.work.some((l) => l.price !== undefined);
  const ink = answer?.by_phone ? null : inkOf(answer?.signature);
  const contact = [company.address, company.phone, company.email].filter((c) => !!c);
  // What stands under the work. The last of these may have to hold the footer (CopyEnd).
  const parts = [
    <div key="total" className="sum">
      <span>{w.total}</span>
      <span>{amount(s.total_with_tax)}</span>
    </div>,
    ...(paper.excluded.length > 0
      ? [
          <div key="out" className="more">
            <div className="k">{w.out}</div>
            <p>{joined(paper.excluded, ", ")}</p>
          </div>,
        ]
      : []),
    ...(paper.note
      ? [
          <div key="note" className="more">
            <div className="k">{w.note}</div>
            <p>{paper.note}</p>
          </div>,
        ]
      : []),
  ];
  return (
    <main className="sheet">
      <header className="h">
        <div>
          <h1>
            <bdi>{company.name}</bdi>
          </h1>
          {contact.length > 0 && <p>{joined(contact, "  ·  ")}</p>}
        </div>
        <div className="r">
          <div className="k">{w.doc}</div>
          <b>{s.number}</b>
        </div>
      </header>
      <div className="i">
        {s.client.name && <Fact label={w.for} value={s.client.name} below={s.client.address} />}
        {paper.title && <Fact label={w.job} value={paper.title} />}
        {s.date && <Fact label={w.date} value={day(s.date, paper.lang, "copy")} />}
        {s.valid_until && <Fact label={w.validTo} value={day(s.valid_until, paper.lang, "copy")} />}
      </div>
      <div className="band">
        <div>
          <div className="k">{w.total}</div>
          <div className="n">{amount(s.total_with_tax)}</div>
          <Parts snapshot={s} w={w} money={amount} />
        </div>
        {state === "approved" && answer && (
          <div className="w">
            <div className="k">{answer.by_phone ? w.okBy : w.by}</div>
            <b>{answer.name}</b>
            <span>
              <Day at={answer.at} lang={paper.lang} style="copy" fixed={answer.by_phone} />
            </span>
            {ink && <Drawn ink={ink} />}
          </div>
        )}
      </div>
      <table>
        <thead>
          <tr>
            <th className="k">{w.desc}</th>
            {prices && <th className="k">{w.amount}</th>}
          </tr>
        </thead>
        <tbody>
          {paper.work.map((l) => (
            <tr key={l.id}>
              <td>
                <bdi>{l.text}</bdi>
              </td>
              {prices && <td>{l.price !== undefined && (l.price === 0 ? w.free : amount(l.price))}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      {!!s.tax && (
        <>
          <div className="sum small">
            <span>{w.price}</span>
            <span>{amount(s.total)}</span>
          </div>
          <div className="sum small">
            <span>{w.tax}</span>
            <span>{amount(s.tax)}</span>
          </div>
        </>
      )}
      {parts.slice(0, -1)}
      <CopyEnd
        view={view}
        before={parts[parts.length - 1]}
        footer={
          <footer className="f">
            <span>{joined([company.name, s.number ?? ""].filter(Boolean), " · ")}</span>
            <span>{w.made}</span>
          </footer>
        }
      />
    </main>
  );
}
