"use client";

import { useEffect, useState } from "react";
import { Frame } from "@/components/estimate/Frame";
import { Notice } from "@/components/estimate/Notice";
import type { Lang } from "@/lib/estimate/schema";

/** Something broke while drawing. Nothing is reported from here: the address holds the link's code. */
export default function EstimateError() {
  const [lang, setLang] = useState<Lang>("en");
  useEffect(() => {
    const now = document.documentElement.lang;
    if (now === "ru" || now === "es") setLang(now);
  }, []);
  return (
    <Frame>
      <Notice kind="failed" lang={lang} />
    </Frame>
  );
}
