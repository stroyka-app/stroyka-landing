"use client";

import { useEffect, useRef } from "react";

/** A typed name in a signature hand, on one line and as large as the line allows. */
export function Script({ text }: { text: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const name = ref.current;
    const line = name?.parentElement;
    if (!name || !line) return;
    const fit = () => {
      name.style.fontSize = "";
      const room = line.clientWidth - (name.offsetLeft - line.clientLeft) * 2;
      const size = parseFloat(getComputedStyle(name).fontSize);
      if (name.scrollWidth > room) name.style.fontSize = `${Math.max(9, ((size * room) / name.scrollWidth) * 0.96)}px`;
    };
    fit();
    document.fonts?.ready.then(fit).catch(() => undefined);
    const watch = new ResizeObserver(fit);
    watch.observe(line);
    return () => watch.disconnect();
  }, [text]);
  return (
    <span ref={ref} className="script">
      {text}
    </span>
  );
}
