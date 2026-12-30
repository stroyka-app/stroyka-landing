import { preload } from "react-dom";

// The faces come from public/fonts: site.css, estimate.css and copy.css here name them, and no build asks
// Google. next/font/local cannot do that without a change: it takes no unicode-range per file of one
// family, so every page would load Cyrillic, or lose it. What next/font did besides is here and in the
// CSS: the preloads below, and the fallback faces.
//
// A file's name ends with the start of its own sha256, and next.config.ts lets browsers keep it for a
// year: a changed file needs a new name (tests/unit/fonts.spec.ts checks it).

/** Only Latin is asked for ahead: Cyrillic loads when a page shows it, so /en never pays for it. */
export const SITE_LATIN = [
  "/fonts/inter/latin.b7d69baf.woff2",
  "/fonts/jetbrains-mono/latin.2c32b9b3.woff2",
  "/fonts/roboto-flex/wdth-latin.752f6049.woff2",
];
export const ESTIMATE_LATIN = [
  "/fonts/inter/latin.b7d69baf.woff2",
  "/fonts/roboto-flex/wdth-opsz-latin.39bc5180.woff2",
];

/** To be called while a layout renders. */
export function preloadFonts(files: string[]): void {
  files.forEach((file) => preload(file, { as: "font", type: "font/woff2", crossOrigin: "" }));
}
