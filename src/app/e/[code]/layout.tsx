import type { Metadata } from "next";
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

export default async function EstimateLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ code: string }>;
}) {
  const { lang } = await readEstimate((await params).code);
  return (
    <html lang={lang}>
      <body>{children}</body>
    </html>
  );
}
