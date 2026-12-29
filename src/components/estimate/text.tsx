import type { ReactNode } from "react";
import { isolated } from "@/lib/estimate/direction";
import { day, money } from "@/lib/estimate/format";
import { paperOf, type Paper } from "@/lib/estimate/paper";
import type { Lang, View } from "@/lib/estimate/schema";
import type { Answered } from "@/lib/estimate/send";
import { fill, pieces, WORDS, type Words } from "@/lib/estimate/words";

/** The marks that stand for what somebody typed: the company, the client, a work line, a contact. */
const TYPED = new Set(["c", "f", "x", "r"]);

/** Everything the parts of the page need to write: words, and what goes into them. */
export interface Text {
  lang: Lang;
  w: Words;
  paper: Paper;
  /** What the client pays, tax included. */
  price: string;
  money: (value: number, currency?: string) => string;
  /** A sentence with the company, the client, the day and the price put in. */
  say: (sentence: string, more?: Record<string, string>) => ReactNode;
  /** The same where only a string will do: a label, a placeholder. */
  plain: (sentence: string) => string;
  /** Why an answer did not go through. */
  why: (reply: Answered["reply"]) => string;
}

export function textOf(view: View): Text {
  const { snapshot: s, company } = view;
  const paper = paperOf(s);
  const lang = paper.lang;
  const w = WORDS[lang];
  const amount = (value: number, currency = s.currency) => money(value, currency, lang);
  const price = amount(s.total_with_tax);
  const values = { c: company.name, f: s.client.name, d: day(s.valid_until, lang), p: price };
  return {
    lang,
    w,
    paper,
    price,
    money: amount,
    say: (sentence, more) =>
      pieces(sentence, { ...values, ...more }).map((piece, i) =>
        piece.key && TYPED.has(piece.key) ? <bdi key={i}>{piece.text}</bdi> : piece.text,
      ),
    plain: (sentence) => fill(sentence, { ...values, c: isolated(company.name), f: isolated(s.client.name ?? "") }),
    why: (reply) => {
      if (reply === "no_connection") return w.notSent;
      if (reply === "slow_down") return w.slow;
      if (reply === "unavailable") return w.wrong;
      if (reply === "bad_input") return w.refused;
      return w.moved;
    },
  };
}
