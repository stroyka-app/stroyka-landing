import type { Snapshot } from "@/lib/estimate/schema";
import type { Words } from "@/lib/estimate/words";

interface Props {
  snapshot: Snapshot;
  w: Words;
  money: (value: number) => string;
}

/** What the total is made of: the price and the tax. Without tax there is nothing to tell apart. */
export function Parts({ snapshot: { total, tax }, w, money }: Props) {
  if (!tax) return null;
  return (
    <div className="parts">
      <p>
        <span>{w.price}</span>
        <b>{money(total)}</b>
      </p>
      <p>
        <span>{w.tax}</span>
        <b>{money(tax)}</b>
      </p>
    </div>
  );
}
