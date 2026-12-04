import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { rupees } from "@/lib/format";
import { PLAYER_ROLE_PLURALS, PLAYER_ROLES } from "@/lib/tournament-options";
import { getTournamentLogins } from "@/lib/tournament-users";
import { dateRange, feeUnit, getRegistrations, getTeams, getTournament, type Registration } from "@/lib/tournaments";
import RegistrationCard from "../../../components/RegistrationCard";
import TeamCard from "../../../components/TeamCard";
import StaffBar from "../../../components/StaffBar";
import StatTiles from "../../../components/StatTiles";
import StatusBadge from "../../../tournaments/StatusBadge";
import TournamentForm from "../TournamentForm";
import RegistrationStatusForm from "./RegistrationStatusForm";
import TournamentActions from "./TournamentActions";
import TournamentLogins from "./TournamentLogins";

export const metadata: Metadata = {
  title: "Tournament: Prostyle Sports Wear",
  robots: { index: false, follow: false },
};

export default function ManageTournamentPage({ params, searchParams }: PageProps<"/manage/tournaments/[id]">) {
  return (
    <Suspense fallback={<p className="p-8 text-center text-sm text-foreground/60">Loading…</p>}>
      <Content params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Content({ params, searchParams }: {
  params: PageProps<"/manage/tournaments/[id]">["params"];
  searchParams: PageProps<"/manage/tournaments/[id]">["searchParams"];
}) {
  const user = await requireUser();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const [t, regs, teams, logins] = await Promise.all([
    getTournament(id, { includeHidden: true }), getRegistrations(id), getTeams(id), getTournamentLogins(id),
  ]);
  if (!t) notFound();
  const corporate = t.kind === "corporate";
  const count = (s: Registration["status"]) => regs.filter((r) => r.status === s).length;
  const teamCount = (s: Registration["status"]) => teams.filter((tm) => tm.status === s).length;
  const confirmed = count("confirmed");
  const role = (PLAYER_ROLES as readonly string[]).includes(String(sp.role)) ? String(sp.role) : null;
  const shown = role ? regs.filter((r) => r.playerRole === role) : regs;
  // Auction pool counts: every registration that isn't rejected.
  const pool = regs.filter((r) => r.status !== "rejected");

  return (
    <>
      <StaffBar user={user} />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
        <Link href="/manage/tournaments" className="text-sm font-semibold text-foreground/60 hover:text-accent-ink">
          ← Tournaments
        </Link>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-black uppercase italic tracking-tight">{t.name}</h1>
            <p className="mt-1 text-sm text-foreground/60">
              {dateRange(t.startsOn, t.endsOn)}
              {t.venue && ` · ${t.venue}`} · {corporate && "Corporate · "}{t.entryFee > 0 ? `${rupees(t.entryFee)} per ${feeUnit(t)}` : "Free entry"}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge t={t} />
            {!t.published && <span className="rounded-full bg-danger/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-danger">Disabled</span>}
            <Link href={`/tournaments/${t.id}`} className="rounded-lg border border-foreground/15 px-3 py-1.5 text-sm font-semibold hover:bg-foreground/5">
              View public page
            </Link>
          </div>
        </div>

        {sp.saved === "1" && (
          <p role="status" className="mt-4 rounded-xl border border-green-600/30 bg-green-600/10 p-3 text-sm font-semibold">
            Tournament saved.{t.published ? " It's on the public Our tournaments page." : " It's disabled, so it isn't on the public page."}
          </p>
        )}

        <TournamentActions id={t.id} name={t.name} published={t.published} registrationOpen={t.registrationOpen} registrations={regs.length} />

        {!t.published && (
          <p className="mt-4 rounded-xl border border-danger/30 bg-danger/5 p-3 text-sm">
            <strong>This tournament is disabled.</strong> It&apos;s hidden from the public Our tournaments page and players can&apos;t register.
            Registrations already received are kept below. Use Enable tournament to show it again.
          </p>
        )}
        {t.published && !t.registrationOpen && !t.finished && (
          <p className="mt-4 rounded-xl border border-foreground/15 bg-foreground/3 p-3 text-sm">
            Registrations are closed. The tournament still shows on the public page, but players can&apos;t register.
          </p>
        )}

        <StatTiles
          tiles={corporate ? [
            { label: "Teams awaiting check", value: teamCount("pending"), strong: teamCount("pending") > 0 },
            { label: "Confirmed teams", value: teamCount("confirmed") },
            { label: "Confirmed players", value: confirmed },
            { label: "Fees confirmed", value: rupees(teamCount("confirmed") * t.entryFee) },
          ] : [
            { label: "Awaiting check", value: count("pending"), strong: count("pending") > 0 },
            { label: "Confirmed players", value: confirmed },
            { label: "Rejected", value: count("rejected") },
            { label: "Fees confirmed", value: rupees(confirmed * t.entryFee) },
          ]}
        />

        <details id="edit" open={sp.edit === "1"} className="mt-6 scroll-mt-4 rounded-xl border border-foreground/10">
          <summary className="cursor-pointer select-none px-4 py-3 text-sm font-bold">Edit tournament details, images and payment</summary>
          <div className="border-t border-foreground/10 p-4 sm:p-5">
            <TournamentForm key={`${t.name}|${t.bannerUrl}|${t.upiQrUrl}|${t.jerseyEnabled}|${t.kind}|${t.teamMinPlayers}|${t.teamMaxPlayers}`} t={t} locked={regs.length > 0} />
          </div>
        </details>

        <TournamentLogins tournamentId={t.id} logins={logins} />

        <div className="mt-8 flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-lg font-bold">{corporate ? `Teams (${teams.length}) · ${regs.length} players` : `Registrations (${regs.length})`}</h2>
          {regs.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {!corporate && (
                <Link href={`/auction/${t.id}`} className="rounded-lg bg-neutral-900 px-3 py-1.5 text-sm font-bold text-white hover:bg-neutral-700 dark:bg-white dark:text-neutral-900">
                  Player auction
                </Link>
              )}
              <Link href={`/manage/tournaments/${t.id}/players`} className="rounded-lg bg-accent px-3 py-1.5 text-sm font-bold text-accent-foreground hover:bg-accent-hover">
                Players list
              </Link>
              <a href={`/manage/tournaments/${t.id}/export`} className="rounded-lg border border-foreground/15 px-3 py-1.5 text-sm font-semibold hover:bg-foreground/5">
                Download CSV
              </a>
            </div>
          )}
        </div>
        {corporate ? (
          teams.length === 0 ? (
            <p className="mt-3 rounded-xl border border-foreground/10 px-4 py-10 text-center text-sm text-foreground/60">
              No teams yet. Share the public page link with companies.
            </p>
          ) : (
            <ul className="mt-3 space-y-3">
              {teams.map((tm, i) => (
                <TeamCard key={tm.id} team={tm} players={regs.filter((r) => r.teamId === tm.id)} n={i + 1}>
                  <RegistrationStatusForm id={tm.id} status={tm.status} note={tm.statusNote} team />
                </TeamCard>
              ))}
            </ul>
          )
        ) : (<>
        {regs.length > 0 && (
          <nav aria-label="Filter by player type" className="mt-3 flex flex-wrap gap-2">
            {[null, ...PLAYER_ROLES].map((r) => {
              const n = r ? pool.filter((x) => x.playerRole === r).length : pool.length;
              const active = r === role;
              return (
                <Link
                  key={r ?? "all"}
                  href={r ? `/manage/tournaments/${t.id}?role=${encodeURIComponent(r)}` : `/manage/tournaments/${t.id}`}
                  aria-current={active ? "page" : undefined}
                  scroll={false}
                  className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${
                    active ? "border-accent bg-accent text-accent-foreground" : "border-foreground/15 hover:bg-foreground/5"
                  }`}
                >
                  {r ? PLAYER_ROLE_PLURALS[r] : "All players"} ({n})
                </Link>
              );
            })}
          </nav>
        )}
        {regs.length > 0 && <p className="mt-2 text-xs text-foreground/60">Counts exclude rejected registrations.</p>}
        {regs.length === 0 ? (
          <p className="mt-3 rounded-xl border border-foreground/10 px-4 py-10 text-center text-sm text-foreground/60">
            No registrations yet. Share the public page link with players.
          </p>
        ) : shown.length === 0 ? (
          <p className="mt-3 rounded-xl border border-foreground/10 px-4 py-10 text-center text-sm text-foreground/60">No {PLAYER_ROLE_PLURALS[role!].toLowerCase()} registered.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {shown.map((r) => (
              <RegistrationCard key={r.id} r={r} n={regs.indexOf(r) + 1}>
                <RegistrationStatusForm id={r.id} status={r.status} note={r.statusNote} />
              </RegistrationCard>
            ))}
          </ul>
        )}
        </>)}
      </main>
    </>
  );
}
