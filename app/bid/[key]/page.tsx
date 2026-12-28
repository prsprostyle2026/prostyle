import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getAuctionState, publicState, teamForBidKey } from "@/lib/auction";
import OwnerBid from "./OwnerBid";

export const metadata: Metadata = {
  title: "Bid for your team: Prostyle Sports Wear",
  description: "Private bidding page for a team owner.",
  robots: { index: false, follow: false },
  referrer: "no-referrer", // don't pass the private address on to other sites
};

// A team owner's private bidding page. No sign-in: whoever has the link can bid for that team, while the
// organiser has bidding from phones switched on.
export default function OwnerBidPage({ params }: PageProps<"/bid/[key]">) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-neutral-950" />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/bid/[key]">["params"] }) {
  const { key } = await params;
  const team = await teamForBidKey(key);
  if (!team) notFound();
  const s = team.open ? await getAuctionState(team.tournamentId) : null;
  if (!s) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-neutral-950 px-6 text-center text-white">
        <h1 className="text-3xl font-black">{team.name}</h1>
        <p className="mt-3 text-white/70">Bidding from phones is switched off right now. Ask the organiser, then open this page again.</p>
      </main>
    );
  }
  return <OwnerBid initial={publicState(s)} bidKey={key} teamId={team.teamId} />;
}
