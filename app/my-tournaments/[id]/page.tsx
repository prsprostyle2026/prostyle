import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireTournamentUser } from "@/lib/auth";
import { PLAYER_ROLE_PLURALS, PLAYER_ROLES, REG_STATUSES, REG_STATUS_LABELS, type RegStatus, regNoQuery } from "@/lib/tournament-options";
import { canSeeTournament, getAllowedTournamentIds } from "@/lib/tournament-users";
import { getRegistrations, getTeams, getTournament } from "@/lib/tournaments";
import RegistrationCard from "../../components/RegistrationCard";
import TeamCard from "../../components/TeamCard";
import StaffBar from "../../components/StaffBar";
import StatTiles from "../../components/StatTiles";
import RegistrationStatusForm from "../../manage/tournaments/[id]/RegistrationStatusForm";
import TournamentHeader from "../../manage/tournaments/TournamentHeader";
import { Icon, btn } from "../../tournaments/ui";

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
  const wantedNo = regNoQuery(q);
  const shown = regs.filter(
    (r) =>
      (!role || r.playerRole === role) &&
      (!status || r.status === status) &&
      (!q ||
        (wantedNo !== null && r.regNo === wantedNo) ||
        [r.playerName, r.phone, r.city, r.previousTeam, r.teamName, r.companyName].some((v) => v.toLowerCase().includes(q))),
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
            ← All my tournaments
          </Link>
        )}
        <TournamentHeader t={t}>
          {t.published && <Link href={`/tournaments/${t.id}`} className={btn.onDark}>Public page</Link>}
          {!corporate && (
            <Link href={`/auction/${t.id}`} className={btn.primary}>
              <Icon name="gavel" className="h-4 w-4" /> Player auction
            </Link>
          )}
        </TournamentHeader>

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
                <TeamCard key={tm.id} team={tm} t={t} players={regs.filter((r) => r.teamId === tm.id)} n={i + 1}>
                  <RegistrationStatusForm id={tm.id} status={tm.status} note={tm.statusNote} team />
                </TeamCard>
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
                placeholder="Search reg. no, name, mobile, city or team"
                aria-label="Search players"
                className="min-w-0 flex-1 rounded-md border border-foreground/15 bg-background px-3 py-2 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/30"
              />
              <button type="submit" className="rounded-md border border-foreground/15 px-4 py-2 text-sm font-semibold hover:bg-foreground/5">
                Search
              </button>
            </form>
            <p className="text-xs text-foreground/60">Player type counts exclude rejected registrations. Confirm a player once the payment and Aadhaar are checked, or reject them with a reason.</p>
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
              <RegistrationCard key={r.id} r={r} t={t} n={regs.indexOf(r) + 1}>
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
