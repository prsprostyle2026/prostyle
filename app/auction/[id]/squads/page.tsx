import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import PrintButton from "@/app/components/PrintButton";
import StaffBar from "@/app/components/StaffBar";
import { PageTitle } from "@/app/tournaments/ui";
import { getAuctionState, requireAuctionAccess, type AuctionState, type AuctionTeam } from "@/lib/auction";
import { RETAINED_LABELS, squadOf } from "@/lib/auction-rules";
import { points } from "@/lib/tournament-options";
import TeamLogo from "../TeamLogo";
import SquadWhatsApp from "./SquadWhatsApp";

export const metadata: Metadata = {
  title: "Squad sheets: Prostyle Sports Wear",
  robots: { index: false, follow: false },
};

// Every team's squad, to print (one team per page) or send to its owner on WhatsApp.
export default function SquadsPage({ params }: PageProps<"/auction/[id]/squads">) {
  return (
    <Suspense fallback={<p className="p-8 text-center text-sm text-foreground/60">Loading…</p>}>
      <Content params={params} />
    </Suspense>
  );
}

function message(s: AuctionState, t: AuctionTeam) {
  const rows = squadOf(s, t.id).map((p, i) => `${i + 1}. ${p.name} (${p.role})${p.retainedAs ? ` - ${RETAINED_LABELS[p.retainedAs]}` : ""} - ${points(p.price ?? 0)}`);
  return [`*${t.name}*`, `${s.tournamentName}: player auction`, "", ...rows, "", `Players: ${t.squad}`, `Spent: ${points(t.spent)}`, `Purse left: ${points(t.purseLeft)}`].join("\n");
}

async function Content({ params }: { params: PageProps<"/auction/[id]/squads">["params"] }) {
  const { id } = await params;
  const user = await requireAuctionAccess(id);
  const s = await getAuctionState(id);
  if (!s || s.kind !== "open") notFound();
  return (
    <>
      <StaffBar user={user.username} variant={user.role === "staff" ? "staff" : "tournament"} />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6 print:max-w-none print:p-0">
        <div className="print:hidden">
          <Link href={`/auction/${id}`} className="text-sm font-semibold text-foreground/60 hover:text-accent-ink">← Player auction</Link>
          <div className="mt-3">
            <PageTitle eyebrow={s.tournamentName} title="Squad sheets" actions={<PrintButton fileName={`${s.tournamentName} squads`} />}>
              Prints one team per page.
            </PageTitle>
          </div>
        </div>
        {s.teams.map((t) => {
          const squad = squadOf(s, t.id);
          return (
            <section key={t.id} aria-label={t.name} className="mt-6 rounded-2xl border border-foreground/10 p-5 print:mt-0 print:break-after-page print:rounded-none print:border-0 print:p-[12mm] print:last:break-after-auto">
              <div className="flex flex-wrap items-center gap-4">
                <TeamLogo name={t.name} url={t.logoUrl} size={64} />
                <div className="min-w-0 flex-1">
                  <h2 className="text-2xl font-black">{t.name}</h2>
                  <p className="text-sm text-foreground/60">{s.tournamentName}{t.ownerName && ` · Owner: ${t.ownerName}`}</p>
                </div>
                {squad.length > 0 && <SquadWhatsApp phone={t.ownerPhone} text={message(s, t)} />}
              </div>
              <div className="mt-4 overflow-x-auto print:overflow-visible">
                <table className="w-full text-left text-sm">
                  <thead className="border-b-2 border-foreground/20 text-xs uppercase tracking-wider text-foreground/60">
                    <tr><th className="py-2 pr-2">#</th><th className="pr-2">Player</th><th className="pr-2">Reg no</th><th className="pr-2">Type</th><th className="text-right">Price</th></tr>
                  </thead>
                  <tbody>
                    {squad.map((p, i) => (
                      <tr key={p.id} className="border-b border-foreground/10">
                        <td className="py-2 pr-2 tabular-nums text-foreground/60">{i + 1}</td>
                        <td className="pr-2 font-semibold">{p.name}{p.retainedAs && <span className="ml-1.5 text-xs font-bold text-accent-ink">{RETAINED_LABELS[p.retainedAs]}</span>}</td>
                        <td className="pr-2 tabular-nums">{p.regNo ?? ""}</td>
                        <td className="pr-2">{p.role}</td>
                        <td className="text-right font-semibold tabular-nums">{points(p.price ?? 0)}</td>
                      </tr>
                    ))}
                    {squad.length === 0 && <tr><td colSpan={5} className="py-6 text-center text-foreground/60">No players yet</td></tr>}
                  </tbody>
                </table>
              </div>
              <p className="mt-3 text-right text-sm">
                {t.squad} players · Spent <strong>{points(t.spent)}</strong> · Purse left <strong>{points(t.purseLeft)}</strong>
              </p>
            </section>
          );
        })}
      </main>
    </>
  );
}
