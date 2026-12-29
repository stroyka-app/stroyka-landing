import type { Metadata } from "next";
import { headers } from "next/headers";
import { Estimate } from "@/components/estimate/Estimate";
import { Frame } from "@/components/estimate/Frame";
import { Notice } from "@/components/estimate/Notice";
import { StillWithoutScript } from "@/components/estimate/StillWithoutScript";
import { isolated } from "@/lib/estimate/direction";
import { readEstimate } from "@/lib/estimate/read";
import { WORDS } from "@/lib/estimate/words";

type Props = { params: Promise<{ code: string }> };

/** What a link preview shows: the company's name, never the work, the price or the address. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const read = await readEstimate((await params).code);
  const title = (read.kind === "estimate" && isolated(read.view.company.name)) || WORDS[read.lang].doc;
  return { title, openGraph: { title }, twitter: { card: "summary", title } };
}

export default async function EstimatePage({ params }: Props) {
  const { code } = await params;
  const read = await readEstimate(code);
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <Frame>
      <StillWithoutScript nonce={nonce} />
      {read.kind === "estimate" ? <Estimate code={code} first={read.view} /> : <Notice kind={read.kind} lang={read.lang} />}
    </Frame>
  );
}
