"use client";

import { useEffect, useRef } from "react";
import { privatePrint } from "./print";

/** Opens the printer's window once the page is set; the button is for a second time. */
export function PrintButton({ label }: { label: string }) {
  const printer = useRef<ReturnType<typeof privatePrint> | null>(null);
  useEffect(() => {
    const mine = privatePrint();
    printer.current = mine;
    let here = true;
    const print = () => {
      if (here) mine.print();
    };
    document.fonts.ready.then(print, print);
    return () => {
      here = false;
      printer.current = null;
      mine.stop();
    };
  }, []);
  return (
    <button type="button" className="print" onClick={() => printer.current?.print()}>
      {label}
    </button>
  );
}
