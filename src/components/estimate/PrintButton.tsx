"use client";

import { useEffect } from "react";

/** Opens the printer's window once the page is set; the button is for a second time. */
export function PrintButton({ label }: { label: string }) {
  useEffect(() => {
    let here = true;
    const print = () => {
      if (here) window.print();
    };
    document.fonts.ready.then(print, print);
    return () => {
      here = false;
    };
  }, []);
  return (
    <button type="button" className="print" onClick={() => window.print()}>
      {label}
    </button>
  );
}
