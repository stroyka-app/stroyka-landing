import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { LookScript } from "@/components/estimate/LookScript";
import { WayBack } from "@/components/estimate/WayBack";
import { ESTIMATE_LATIN, preloadFonts } from "@/fonts/preload";
import { NOWHERE } from "@/lib/estimate/path";
import { readEstimate } from "@/lib/estimate/read";

// The client's page of an estimate. A layout of its own: none of the website's analytics, pixels,
// cookies, banner or styles. Headers and the nonce come from src/middleware.ts. An independent
// document, so what is added to [locale]/layout.tsx never lands here.

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  referrer: "no-referrer",
  icons: { icon: "/favicon-32.png", apple: "/apple-touch-icon.png" },
  // What a boss typed stays text: iOS must not turn a number, a date or an address into a link.
  formatDetection: { telephone: false, date: false, address: false, email: false, url: false },
};

/** The page goes on under Safari's bars and round the clock (css/sky.css). */
export const viewport: Viewport = { viewportFit: "cover", colorScheme: "light" };

export default async function EstimateLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ code: string }>;
}) {
  // Before anything is waited for: then it goes out in the answer's Link header, ahead of the page.
  preloadFonts(ESTIMATE_LATIN);
  const { code } = await params;
  const read = await readEstimate(code);
  const nowhere = NOWHERE.endsWith(`/${code}`);
  const evening = read.kind === "estimate" && read.view.state === "approved";
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang={read.lang} data-top={evening ? "evening" : "morning"} data-bottom={evening ? "evening" : "bone"}>
      <head>{nowhere ? <WayBack nonce={nonce} /> : <LookScript nonce={nonce} />}</head>
      <body>{children}</body>
    </html>
  );
}
