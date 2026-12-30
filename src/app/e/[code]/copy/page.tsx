import type { Metadata, Viewport } from "next";
import { redirect } from "next/navigation";
import { Copy } from "@/components/estimate/Copy";
import { copyFont } from "@/components/estimate/fonts";
import { PrintButton } from "@/components/estimate/PrintButton";
import { isolated } from "@/lib/estimate/direction";
import { isLook, LOOK_QUERY } from "@/lib/estimate/look";
import { readEstimate } from "@/lib/estimate/read";
import { WORDS } from "@/lib/estimate/words";
import "@/components/estimate/css/copy.css";

// "Save a copy": a page to print or save as PDF, until the app's own PDF is there (Task 13).

type Props = { params: Promise<{ code: string }>; searchParams: Promise<{ look?: string | string[] }> };

/** A phone shows the whole sheet, as it would a PDF. */
export const viewport: Viewport = { width: 872, initialScale: undefined, viewportFit: "auto" };

/** The title is the name a browser gives the saved file. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const read = await readEstimate((await params).code);
  if (read.kind !== "estimate") return { title: WORDS[read.lang].doc };
  const { company, snapshot } = read.view;
  const file = [snapshot.number, isolated(company.name)].filter(Boolean).join(" ");
  return { title: file || WORDS[read.lang].doc, openGraph: { title: isolated(company.name) } };
}

export default async function CopyPage({ params, searchParams }: Props) {
  const { code } = await params;
  const read = await readEstimate(code);
  // The estimate's own page says what is wrong. From a look it is one again.
  if (read.kind !== "estimate") redirect(`/e/${code}${isLook((await searchParams).look) ? LOOK_QUERY : ""}`);
  return (
    <div className={`copy ${copyFont.variable}`}>
      <PrintButton label={WORDS[read.lang].print} />
      <Copy view={read.view} />
    </div>
  );
}
