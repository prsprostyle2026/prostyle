import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireTournamentUser } from "@/lib/auth";
import { rupees } from "@/lib/format";
import { PLAYER_ROLE_PLURALS, PLAYER_ROLES, REG_STATUSES, REG_STATUS_LABELS, type RegStatus } from "@/lib/tournament-options";
import { canSeeTournament, getAllowedTournamentIds } from "@/lib/tournament-users";
import { dateRange, feeUnit, getRegistrations, getTeams, getTournament } from "@/lib/tournaments";
import RegistrationCard from "../../components/RegistrationCard";
import TeamCard from "../../components/TeamCard";
import StaffBar from "../../components/StaffBar";
import StatTiles from "../../components/StatTiles";
import StatusBadge from "../../tournaments/StatusBadge";

export const metadata: Metadata = {
  title: "Registered players: Prostyle Sports Wear",
  robots: { index: false, follow: false },
};

export default function MyTournamentPage({ params, searchParams }: PageProps<"/my-tournaments/[id]">) {
  return (
    <Suspense fallback={<p className="p-8 text-center text-sm text-foreground/60">Loading…</p>}>
      <Content params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Content({ params, searchParams }: {
  params: PageProps<"/my-tournaments/[id]">["params"];
  searchParams: PageProps<"/my-tournaments/[id]">["searchParams"];
}) {
  const user = await requireTournamentUser();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  // Same "not found" for tournaments that don't exist and ones this login wasn't given.
  if (!(await canSeeTournament(user.id, id))) notFound();
  const [t, regs, teams, allowed] = await Promise.all([
    getTournament(id, { includeHidden: true }), getRegistrations(id), getTeams(id), getAllowedTournamentIds(user.id),
  ]);
  if (!t) notFound();
  const corporate = t.kind === "corporate";
  const teamCount = (s: RegStatus) => teams.filter((tm) => tm.status === s).length;

  const count = (s: RegStatus) => regs.filter((r) => r.status === s).length;
  const role = (PLAYER_ROLES as readonly string[]).includes(String(sp.role)) ? String(sp.role) : null;
  const status = (REG_STATUSES as readonly string[]).includes(String(sp.status)) ? (String(sp.status) as RegStatus) : null;
  const q = String(sp.q ?? "").trim().toLowerCase().slice(0, 60);
  const shown = regs.filter(
    (r) =>
      (!role || r.playerRole === role) &&
      (!status || r.status === status) &&
      (!q || [r.playerName, r.phone, r.city, r.previousTeam, r.teamName, r.companyName].some((v) => v.toLowerCase().includes(q))),
  );
  const pool = regs.filter((r) => r.status !== "rejected");
  const href = (next: { role?: string | null; status?: string | null }) => {
    const p = new URLSearchParams();
    const r2 = next.role !== undefined ? next.role : role;
    const s2 = next.status !== undefined ? next.status : status;
    if (r2) p.set("role", r2);
    if (s2) p.set("status", s2);
    if (q) p.set("q", q);
    const qs = p.toString();
    return `/my-tournaments/${t.id}${qs ? `?${qs}` : ""}`;
  };

  return (
    <>
      <StaffBar user={user.username} variant="tournament" />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
        {allowed.length > 1 && (
          <Link href="/my-tournaments" className="text-sm font-semibold text-foreground/60 hover:text-accent-ink">
            ← My tournaments
          </Link>
        )}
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
            {t.published && (
              <Link href={`/tournaments/${t.id}`} className="rounded-lg border border-foreground/15 px-3 py-1.5 text-sm font-semibold hover:bg-foreground/5">
                Public page
              </Link>
            )}
          </div>
        </div>

        <StatTiles
          tiles={corporate ? [
            { label: "Teams", value: teams.length },
            { label: "Players", value: regs.length },
            { label: "Teams awaiting check", value: teamCount("pending") },
            { label: "Confirmed teams", value: teamCount("confirmed") },
          ] : [
            { label: "Registered", value: regs.length },
            { label: "Awaiting check", value: count("pending") },
            { label: "Confirmed", value: count("confirmed") },
            { label: "Rejected", value: count("rejected") },
          ]}
        />

        <div className="mt-8 flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-lg font-bold">{corporate ? "Registered teams" : "Registered players"}</h2>
          {regs.length > 0 && !corporate && (
            <Link href={`/auction/${t.id}`} className="ml-auto rounded-lg bg-accent px-3 py-1.5 text-sm font-bold text-accent-foreground hover:bg-accent-hover">
              Player auction
            </Link>
          )}
          {regs.length > 0 && (
            <a href={`/my-tournaments/${t.id}/export`} className="rounded-lg border border-foreground/15 px-3 py-1.5 text-sm font-semibold hover:bg-foreground/5">
              Download CSV
            </a>
          )}
        </div>

        {corporate ? (
          teams.length === 0 ? (
            <p className="mt-3 rounded-xl border border-foreground/10 px-4 py-10 text-center text-sm text-foreground/60">No teams have registered yet.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {teams.map((tm, i) => (
                <TeamCard key={tm.id} team={tm} players={regs.filter((r) => r.teamId === tm.id)} n={i + 1} />
              ))}
            </ul>
          )
        ) : (<>
        {regs.length > 0 && (
          <div className="mt-3 space-y-3">
            <nav aria-label="Player type" className="flex flex-wrap gap-2">
              {[null, ...PLAYER_ROLES].map((r) => (
                <Chip key={r ?? "all"} href={href({ role: r })} active={r === role}>
                  {r ? PLAYER_ROLE_PLURALS[r] : "All players"} ({r ? pool.filter((x) => x.playerRole === r).length : pool.length})
                </Chip>
              ))}
            </nav>
            <nav aria-label="Status" className="flex flex-wrap gap-2">
              {[null, ...REG_STATUSES].map((s) => (
                <Chip key={s ?? "any"} href={href({ status: s })} active={s === status} small>
                  {s ? REG_STATUS_LABELS[s] : "Any status"} ({s ? count(s) : regs.length})
                </Chip>
              ))}
            </nav>
            <form className="flex max-w-md gap-2" action={`/my-tournaments/${t.id}`}>
              {role && <input type="hidden" name="role" value={role} />}
              {status && <input type="hidden" name="status" value={status} />}
              <input
                name="q"
                type="search"
                defaultValue={q}
                placeholder="Search name, mobile, city or team"
                aria-label="Search players"
                className="min-w-0 flex-1 rounded-md border border-foreground/15 bg-background px-3 py-2 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/30"
              />
              <button type="submit" className="rounded-md border border-foreground/15 px-4 py-2 text-sm font-semibold hover:bg-foreground/5">
                Search
              </button>
            </form>
            <p className="text-xs text-foreground/60">Player type counts exclude rejected registrations. Prostyle staff confirm or reject each registration.</p>
          </div>
        )}

        {regs.length === 0 ? (
          <p className="mt-3 rounded-xl border border-foreground/10 px-4 py-10 text-center text-sm text-foreground/60">No players have registered yet.</p>
        ) : shown.length === 0 ? (
          <p className="mt-3 rounded-xl border border-foreground/10 px-4 py-10 text-center text-sm text-foreground/60">
            No players match. <Link href={`/my-tournaments/${t.id}`} className="font-semibold text-accent-ink hover:underline">Show all</Link>
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {shown.map((r) => (
              <RegistrationCard key={r.id} r={r} n={regs.indexOf(r) + 1} />
            ))}
          </ul>
        )}
        </>)}
      </main>
    </>
  );
}

function Chip({ href, active, small, children }: { href: string; active: boolean; small?: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      scroll={false}
      className={`rounded-full border font-semibold ${small ? "px-2.5 py-1 text-xs" : "px-3 py-1.5 text-sm"} ${
        active ? "border-accent bg-accent text-accent-foreground" : "border-foreground/15 hover:bg-foreground/5"
      }`}
    >
      {children}
    </Link>
  );
}
