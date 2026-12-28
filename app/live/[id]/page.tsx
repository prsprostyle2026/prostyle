import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import AuctionScreen from "@/app/auction/[id]/screen/AuctionScreen";
import { getPublicAuction } from "@/lib/auction";

export const metadata: Metadata = {
  title: "Live player auction: Prostyle Sports Wear",
  description: "Follow the player auction live.",
  robots: { index: false, follow: false },
};

// The auction for families and players to follow on their phones, without signing in. Only while the
// organiser has the public live page switched on.
export default function LivePage({ params }: PageProps<"/live/[id]">) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-neutral-950" />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/live/[id]">["params"] }) {
  const { id } = await params;
  const s = await getPublicAuction(id);
  if (!s) notFound();
  return <AuctionScreen initial={s} stateUrl={`/live/${id}/state`} pollMs={3000} />;
}
