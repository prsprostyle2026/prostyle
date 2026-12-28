import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getPublicPlayers } from "@/lib/auction";
import PlayerList from "./PlayerList";

// The tournament's name stays out of the title, and search engines are kept away: this page is for people sent the link.
export const metadata: Metadata = {
  title: "Auction players: Prostyle Sports Wear",
  description: "The players in the auction, for team owners.",
  robots: { index: false, follow: false },
};

// Every confirmed player, for team owners to study before the auction. No sign-in, but only while the
// organiser has the list switched on.
export default function PlayersPage({ params }: PageProps<"/players/[id]">) {
  return (
    <Suspense fallback={<p className="flex-1 p-8 text-center text-sm text-foreground/60">Loading…</p>}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/players/[id]">["params"] }) {
  const { id } = await params;
  const s = await getPublicPlayers(id);
  if (!s) notFound();
  const team = (teamId: string | null) => s.teams.find((t) => t.id === teamId)?.name ?? "";
  return (
    <PlayerList
      name={s.tournamentName}
      categories={s.categories.map((c) => c.name)}
      players={s.players.map((p) => ({
        id: p.id, regNo: p.regNo, name: p.name, photoUrl: p.photoUrl, role: p.role, batting: p.batting, bowling: p.bowling, city: p.city,
        previousTeam: p.previousTeam, achievements: p.achievements, basePrice: p.basePrice,
        category: s.categories.find((c) => c.id === p.categoryId)?.name ?? "",
        team: p.status === "sold" ? team(p.teamId) : "",
        retainedAs: p.retainedAs,
      }))}
    />
  );
}
