import { day, money } from "@/lib/estimate/format";
import { paperOf, type Paper } from "@/lib/estimate/paper";
import type { Lang, View } from "@/lib/estimate/schema";
import { fill, WORDS, type Words } from "@/lib/estimate/words";

/** Everything the parts of the page need to write: words, and what goes into them. */
export interface Text {
  lang: Lang;
  w: Words;
  paper: Paper;
  /** What the client pays, tax included. */
  price: string;
  money: (value: number, currency?: string) => string;
  /** A sentence with the company, the client, the day and the price put in. */
  say: (sentence: string, more?: Record<string, string>) => string;
}

export function textOf(view: View): Text {
  const { snapshot: s, company } = view;
  const paper = paperOf(s);
  const lang = paper.lang;
  const amount = (value: number, currency = s.currency) => money(value, currency, lang);
  const price = amount(s.total_with_tax);
  const values = { c: company.name, f: s.client.name, d: day(s.valid_until, lang), p: price };
  return { lang, w: WORDS[lang], paper, price, money: amount, say: (t, more) => fill(t, { ...values, ...more }) };
}
