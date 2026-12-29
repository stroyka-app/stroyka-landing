import { Great_Vibes, Inter, Noto_Sans, Roboto_Flex } from "next/font/google";

// next/font downloads these at build time and serves them from our own host. All four have Cyrillic;
// it loads only when a Russian page needs it.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const flex = Roboto_Flex({ subsets: ["latin"], axes: ["wdth", "opsz"], variable: "--font-flex" });
const script = Great_Vibes({ subsets: ["latin"], weight: "400", variable: "--font-script", preload: false });

export const pageFonts = `${inter.variable} ${flex.variable} ${script.variable}`;

/** The copy to keep, as our invoices are set. */
export const copyFont = Noto_Sans({ subsets: ["latin"], variable: "--font-copy", preload: false });
