import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getAuctionState, requireAuctionAccess } from "@/lib/auction";
import { points } from "@/lib/tournament-options";
import StaffBar from "../../components/StaffBar";
import AuctionConsole from "./AuctionConsole";
import AuctionSetup from "./AuctionSetup";

export const metadata: Metadata = {
  title: "Player auction: Prostyle Sports Wear",
  robots: { index: false, follow: false },
};

export default function AuctionPage({ params }: PageProps<"/auction/[id]">) {
  return (
    <Suspense fallback={<p className="p-8 text-center text-sm text-foreground/60">Loading…</p>}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/auction/[id]">["params"] }) {
  const { id } = await params;
  const user = await requireAuctionAccess(id);
  const s = await getAuctionState(id);
  if (!s) notFound();
  const back = user.role === "staff" ? `/manage/tournaments/${id}` : `/my-tournaments/${id}`;
  const sold = s.players.filter((p) => p.status === "sold");
  const started = sold.length > 0 || s.players.some((p) => p.status === "unsold") || s.currentId !== null;

  return (
    <>
      <StaffBar user={user.username} variant={user.role === "staff" ? "staff" : "tournament"} />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
        <Link href={back} className="text-sm font-semibold text-foreground/60 hover:text-accent-ink">
          ← {s.tournamentName}
        </Link>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-black uppercase italic tracking-tight">Player auction</h1>
            <p className="mt-1 text-sm text-foreground/60">
              {s.teams.length} teams · purse {points(s.settings.purse)} each · base price {points(s.settings.basePrice)} · {sold.length} of{" "}
              {s.players.length} players sold
            </p>
          </div>
          {s.kind === "open" && (
            <div className="flex flex-wrap gap-2">
              <a
                href={`/auction/${id}/screen`}
                target="_blank"
                rel="noopener"
                className="rounded-lg bg-accent px-4 py-2.5 text-sm font-bold text-accent-foreground hover:bg-accent-hover"
              >
                Open big screen ↗
              </a>
              {sold.length > 0 && (
                <a href={`/auction/${id}/export`} className="rounded-lg border border-foreground/15 px-4 py-2.5 text-sm font-semibold hover:bg-foreground/5">
                  Download squads CSV
                </a>
              )}
            </div>
          )}
        </div>

        {s.kind !== "open" ? (
          <p className="mt-6 rounded-xl border border-foreground/10 px-4 py-10 text-center text-sm text-foreground/60">
            Auctions are only for open tournaments. In corporate tournaments each company registers its own team.
          </p>
        ) : (
          <>
            <details open={s.teams.length < 2} className="mt-6 rounded-xl border border-foreground/10">
              <summary className="cursor-pointer select-none px-4 py-3 text-sm font-bold">
                Auction setup: purse, base price and teams ({s.teams.length})
              </summary>
              <div className="border-t border-foreground/10 p-4 sm:p-5">
                <AuctionSetup tournamentId={id} settings={s.settings} teams={s.teams} started={started} />
              </div>
            </details>
            {s.players.length === 0 ? (
              <p className="mt-6 rounded-xl border border-foreground/10 px-4 py-10 text-center text-sm text-foreground/60">
                No players in the auction pool yet. Only confirmed registrations are auctioned: confirm players on the tournament page first.
              </p>
            ) : (
              <AuctionConsole s={s} />
            )}
          </>
        )}
      </main>
    </>
  );
}
