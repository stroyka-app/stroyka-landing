import type { Metadata } from "next";
import { headers } from "next/headers";
import { Estimate } from "@/components/estimate/Estimate";
import { Frame } from "@/components/estimate/Frame";
import { HideLook } from "@/components/estimate/HideLook";
import { Notice } from "@/components/estimate/Notice";
import { StillWithoutScript } from "@/components/estimate/StillWithoutScript";
import { isolated } from "@/lib/estimate/direction";
import { isLook } from "@/lib/estimate/look";
import { readEstimate } from "@/lib/estimate/read";
import { WORDS } from "@/lib/estimate/words";

type Props = { params: Promise<{ code: string }>; searchParams: Promise<{ look?: string | string[] }> };

/** What a link preview shows: the company's name, never the work, the price or the address. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const read = await readEstimate((await params).code);
  const title = (read.kind === "estimate" && isolated(read.view.company.name)) || WORDS[read.lang].doc;
  return { title, openGraph: { title }, twitter: { card: "summary", title } };
}

export default async function EstimatePage({ params, searchParams }: Props) {
  const { code } = await params;
  const look = isLook((await searchParams).look);
  const read = await readEstimate(code);
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <Frame>
      <StillWithoutScript nonce={nonce} />
      {look && <HideLook />}
      {read.kind === "estimate" ? (
        <Estimate code={code} first={read.view} look={look} />
      ) : (
        <Notice kind={read.kind} lang={read.lang} look={look} />
      )}
    </Frame>
  );
}
