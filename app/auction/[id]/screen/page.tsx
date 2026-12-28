import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getAuctionState, requireAuctionAccess } from "@/lib/auction";
import AuctionScreen from "./AuctionScreen";

export const metadata: Metadata = {
  title: "Auction screen: Prostyle Sports Wear",
  robots: { index: false, follow: false },
};

// Full-screen auction display for a projector or TV. Updates itself every second or two.
export default function ScreenPage({ params }: PageProps<"/auction/[id]/screen">) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-neutral-950" />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/auction/[id]/screen">["params"] }) {
  const { id } = await params;
  await requireAuctionAccess(id);
  const s = await getAuctionState(id);
  if (!s) notFound();
  return <AuctionScreen initial={s} stateUrl={`/auction/${id}/state`} />;
}
