import type { Lang } from "./schema";

// Money and days as the app writes them (job-costing-app money_format.dart, currency_symbols.dart),
// so that the client's page and the contractor's phone show the same figures.

/** The app's own table; every currency a company can choose. Order and glyphs are the app's. */
export const CURRENCY_SYMBOLS: Readonly<Record<string, string>> = {
  USD: "$", MXN: "MX$", EUR: "€", RUB: "₽", CAD: "CA$", GBP: "£", AUD: "A$", AED: "AED", GEL: "₾",
  DOP: "RD$", COP: "COL$", ARS: "AR$", CLP: "CLP$", PEN: "S/", GTQ: "Q", HNL: "L", CRC: "₡",
  UAH: "₴", KZT: "₸", BYN: "Br", AMD: "֏", AZN: "₼", UZS: "soʻm", KGS: "сом",
  NZD: "NZ$", ZAR: "R", INR: "₹", PHP: "₱", BRL: "R$", PLN: "zł", TRY: "₺", ILS: "₪", CHF: "CHF",
  BOB: "Bs", VES: "Bs.", PYG: "Gs", UYU: "$U", NIO: "C$", KRW: "₩", ETB: "ETB", MDL: "lei", KES: "KSh",
};

const NBSP = "\u00a0";
const LOCALE: Record<Lang, string> = { en: "en-US", ru: "ru-RU", es: "es-US" };

/** Browsers and servers differ in which space they put; one kind, or React finds a difference. */
const oneSpace = (s: string, space: string) => s.replace(/[\u00a0\u202f\u2009]/g, space);

/** `$18,400`, `$18,400.50`, `18 400 ₽`. Cents only when there are any, or always with `cents`. */
export function money(value: number, currency: string, lang: Lang, cents = false): string {
  const whole = Math.round(value * 100) % 100 === 0;
  const figure = oneSpace(
    new Intl.NumberFormat(lang === "ru" ? "ru-RU" : "en-US", {
      minimumFractionDigits: whole && !cents ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(value),
    NBSP,
  );
  const symbol = Object.hasOwn(CURRENCY_SYMBOLS, currency) ? CURRENCY_SYMBOLS[currency] : currency;
  if (lang === "ru") return `${figure}${NBSP}${symbol}`;
  // "AED 18,400", but "$18,400".
  return /[\p{L}./]$/u.test(symbol) ? `${symbol}${NBSP}${figure}` : `${symbol}${figure}`;
}

export type DayStyle = "long" | "short" | "copy";
const STYLES: Record<DayStyle, Intl.DateTimeFormatOptions> = {
  long: { month: "long", day: "numeric", year: "numeric" },
  short: { month: "short", day: "numeric" },
  copy: { month: "short", day: "numeric", year: "numeric" },
};

/**
 * A day in words. "2026-12-28" is a day and stays that day everywhere; a moment is shown in the
 * reader's time zone, or in `zone`. Empty for something that is no date.
 */
export function day(value: string | undefined, lang: Lang, style: DayStyle = "long", zone?: string): string {
  const at = new Date(value ?? "");
  if (!value || Number.isNaN(at.getTime())) return "";
  const timeZone = /^\d{4}-\d{2}-\d{2}$/.test(value) ? "UTC" : zone;
  const parts = new Intl.DateTimeFormat(LOCALE[lang], { ...STYLES[style], timeZone }).formatToParts(at);
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const [d, m, y] = [part("day"), part("month"), part("year")];
  // The order is ours: Safari writes "dic 28" where the server writes "28 dic".
  if (lang === "en") return y ? `${m} ${d}, ${y}` : `${m} ${d}`;
  if (lang === "es" && style === "long") return `${d} de ${m} de ${y}`;
  return [d, m, y].filter(Boolean).join(" ");
}
