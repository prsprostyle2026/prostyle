import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { countPendingPlayers, getAuctionState, getBidPaths, requireAuctionAccess } from "@/lib/auction";
import { points } from "@/lib/tournament-options";
import { SITE_URL } from "@/lib/site";
import StaffBar from "../../components/StaffBar";
import { PageTitle, btn } from "../../tournaments/ui";
import AuctionConsole from "./AuctionConsole";
import AuctionSetup from "./AuctionSetup";
import PlayerSetup from "./PlayerSetup";
import ReadyCheck from "./ReadyCheck";
import SharePanel from "./SharePanel";
import StartOver from "./StartOver";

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
  const bidPaths = s.ownerBids ? await getBidPaths(id) : {};
  const back = user.role === "staff" ? `/manage/tournaments/${id}` : `/my-tournaments/${id}`;
  const sold = s.players.filter((p) => p.status === "sold");
  const started = sold.length > 0 || s.players.some((p) => p.status === "unsold") || s.currentId !== null;
  // Players put in without bidding don't count: that happens while setting up.
  const results = s.players.filter((p) => p.status !== "available" && !p.retainedAs).length;
  const bidding = results > 0 || s.currentId !== null;
  const pendingPlayers = bidding ? 0 : await countPendingPlayers(id);

  return (
    <>
      <StaffBar user={user.username} variant={user.role === "staff" ? "staff" : "tournament"} />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
        <Link href={back} className="text-sm font-semibold text-foreground/60 hover:text-accent-ink">
          ← {s.tournamentName}
        </Link>
        <div className="mt-3">
          <PageTitle
            eyebrow={s.tournamentName}
            title="Player auction"
            actions={
              s.kind === "open" && (
                <>
                  {sold.length > 0 && (
                    <Link href={`/auction/${id}/squads`} className={btn.outline}>
                      Squad sheets
                    </Link>
                  )}
                  {sold.length > 0 && (
                    <a href={`/auction/${id}/export`} className={btn.outline}>
                      Download squads CSV
                    </a>
                  )}
                  <a href={`/auction/${id}/screen`} target="_blank" rel="noopener" className={btn.primary}>
                    Open big screen ↗
                  </a>
                </>
              )
            }
          >
            {s.teams.length} teams · purse {points(s.settings.purse)}{s.teams.every((t) => t.ownPurse === null) && " each"} · base price {points(s.settings.basePrice)} · {sold.length} of {s.players.length} players sold
          </PageTitle>
        </div>

        {s.kind !== "open" ? (
          <p className="mt-6 rounded-xl border border-foreground/10 px-4 py-10 text-center text-sm text-foreground/60">
            Auctions are only for open tournaments. In corporate tournaments each company registers its own team.
          </p>
        ) : (
          <>
            {!bidding && <ReadyCheck s={s} pendingPlayers={pendingPlayers} />}
            <details open={s.teams.length < 2} className="mt-6 rounded-2xl border border-foreground/10 shadow-sm">
              <summary className="cursor-pointer select-none px-4 py-3 text-sm font-bold">
                Auction setup: purse, base price and teams ({s.teams.length})
              </summary>
              <div className="border-t border-foreground/10 p-4 sm:p-5">
                <AuctionSetup tournamentId={id} settings={s.settings} teams={s.teams} players={s.players} currentId={s.currentId} started={started} />
              </div>
            </details>
            {s.players.length > 0 && (
              <details className="mt-3 rounded-2xl border border-foreground/10 shadow-sm">
                <summary className="cursor-pointer select-none px-4 py-3 text-sm font-bold">Players: categories, base prices, captains and retained</summary>
                <div className="border-t border-foreground/10 p-4 sm:p-5">
                  <PlayerSetup s={s} />
                </div>
              </details>
            )}
            <details className="mt-3 rounded-2xl border border-foreground/10 shadow-sm">
              <summary className="cursor-pointer select-none px-4 py-3 text-sm font-bold">
                Sharing: player list ({s.playerList ? "on" : "off"}), public live page and YouTube overlay ({s.publicLive ? "on" : "off"}), owners&apos; phones ({s.ownerBids ? "on" : "off"}), sponsor logo
              </summary>
              <div className="border-t border-foreground/10 p-4 sm:p-5">
                <SharePanel s={s} bidPaths={bidPaths} siteUrl={SITE_URL} />
              </div>
            </details>
            {bidding && (
              <details className="mt-3 rounded-2xl border border-foreground/10 shadow-sm">
                <summary className="cursor-pointer select-none px-4 py-3 text-sm font-bold">Start over after a practice run</summary>
                <div className="border-t border-foreground/10 p-4 sm:p-5">
                  <StartOver tournamentId={id} results={results} />
                </div>
              </details>
            )}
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
