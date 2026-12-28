import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { PLAYER_ROLE_PLURALS, PLAYER_ROLES, REG_STATUS_LABELS, REG_STATUSES, type RegStatus, regNoQuery } from "@/lib/tournament-options";
import { whenLabel, getRegistrations, getTournament, type Registration } from "@/lib/tournaments";
import PrintButton from "../../../../components/PrintButton";
import { PageTitle, btn } from "../../../../tournaments/ui";
import StaffBar from "../../../../components/StaffBar";

export const metadata: Metadata = {
  title: "Players: Prostyle Sports Wear",
  robots: { index: false, follow: false },
};

const STATUS_FILTERS = [
  { key: "active", label: "All except rejected" },
  ...REG_STATUSES.map((s) => ({ key: s, label: REG_STATUS_LABELS[s] })),
  { key: "all", label: "Everyone" },
] as const;
type StatusFilter = (typeof STATUS_FILTERS)[number]["key"];

const SORTS = [
  { key: "registered", label: "Registration order" },
  { key: "name", label: "Name" },
  { key: "type", label: "Player type" },
  { key: "age", label: "Age" },
] as const;
type Sort = (typeof SORTS)[number]["key"];

export default function PlayersPage({ params, searchParams }: PageProps<"/manage/tournaments/[id]/players">) {
  return (
    <Suspense fallback={<p className="p-8 text-center text-sm text-foreground/60">Loading…</p>}>
      <Content params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Content({ params, searchParams }: {
  params: PageProps<"/manage/tournaments/[id]/players">["params"];
  searchParams: PageProps<"/manage/tournaments/[id]/players">["searchParams"];
}) {
  const user = await requireUser();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const [t, regs] = await Promise.all([getTournament(id, { includeHidden: true }), getRegistrations(id)]);
  if (!t) notFound();
  const corporate = t.kind === "corporate";

  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const role = (PLAYER_ROLES as readonly string[]).includes(one(sp.role)) ? one(sp.role) : "";
  const status: StatusFilter = STATUS_FILTERS.some((f) => f.key === one(sp.status)) ? (one(sp.status) as StatusFilter) : "active";
  const sort: Sort = SORTS.some((s) => s.key === one(sp.sort)) ? (one(sp.sort) as Sort) : "registered";
  const q = one(sp.q).trim().slice(0, 60);

  // Registration number (open tournaments), else the registration order; shown as #.
  const number = new Map(regs.map((r, i) => [r.id, r.regNo ?? i + 1]));
  const wanted = regNoQuery(q);
  const byStatus = regs.filter((r) => (status === "all" ? true : status === "active" ? r.status !== "rejected" : r.status === status));
  const needle = q.toLowerCase();
  const players = byStatus
    .filter((r) => !role || r.playerRole === role)
    .filter((r) =>
      !needle ||
      (wanted !== null && number.get(r.id) === wanted) ||
      [r.playerName, r.phone, r.city, r.previousTeam, r.teamName, r.companyName, r.employeeId].some((x) => x.toLowerCase().includes(needle)),
    )
    .sort(sorter(sort, number));

  const href = (change: Record<string, string>) => {
    const next = { role, status: status === "active" ? "" : status, sort: sort === "registered" ? "" : sort, q, ...change };
    const qs = new URLSearchParams(Object.entries(next).filter(([, v]) => v)).toString();
    return `/manage/tournaments/${t.id}/players${qs ? `?${qs}` : ""}`;
  };
  const filterLabel = [role ? PLAYER_ROLE_PLURALS[role] : "All players", STATUS_FILTERS.find((f) => f.key === status)!.label.toLowerCase(), q && `matching "${q}"`]
    .filter(Boolean)
    .join(", ");

  return (
    <>
      {/* The table is wide, so print it on landscape pages. */}
      <style>{`@media print { @page { size: A4 landscape; margin: 8mm; } }`}</style>
      <StaffBar user={user} />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 print:max-w-none print:p-0">
        <div className="print:hidden">
          <Link href={`/manage/tournaments/${t.id}`} className="text-sm font-semibold text-foreground/60 hover:text-accent-ink">
            ← {t.name}
          </Link>
        </div>
        <div className="mt-3">
          <PageTitle
            eyebrow={t.name}
            title="Player list"
            actions={
              <div className="flex flex-wrap gap-2 print:hidden">
                {regs.length > 0 && (
                  <a href={`/manage/tournaments/${t.id}/export`} className={btn.outline}>
                    Download CSV
                  </a>
                )}
                <PrintButton fileName={`${t.name} players`} label="Print list" />
              </div>
            }
          >
            {whenLabel(t)}
            {t.venue && ` · ${t.venue}`} · {filterLabel}: <span className="font-semibold text-foreground">{players.length}</span>
          </PageTitle>
        </div>

        {/* Filters */}
        <div className="mt-5 space-y-3 print:hidden">
          <nav aria-label="Player type" className="flex flex-wrap gap-2">
            {["", ...PLAYER_ROLES].map((r) => (
              <Chip key={r || "all"} href={href({ role: r })} active={r === role}>
                {r ? PLAYER_ROLE_PLURALS[r] : "All types"} ({r ? byStatus.filter((x) => x.playerRole === r).length : byStatus.length})
              </Chip>
            ))}
          </nav>
          <form action={`/manage/tournaments/${t.id}/players`} className="flex flex-wrap items-end gap-2">
            {role && <input type="hidden" name="role" value={role} />}
            <label className="block space-y-1">
              <span className="block text-xs font-medium text-foreground/70">Status</span>
              <select name="status" defaultValue={status} className={selectCls}>
                {STATUS_FILTERS.map((f) => (
                  <option key={f.key} value={f.key}>
                    {f.label} ({f.key === "all" ? regs.length : f.key === "active" ? regs.filter((r) => r.status !== "rejected").length : regs.filter((r) => r.status === f.key).length})
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="block text-xs font-medium text-foreground/70">Sort by</span>
              <select name="sort" defaultValue={sort} className={selectCls}>
                {SORTS.map((s) => (
                  <option key={s.key} value={s.key}>{s.label}</option>
                ))}
              </select>
            </label>
            <label className="block min-w-48 flex-1 space-y-1 sm:max-w-xs">
              <span className="block text-xs font-medium text-foreground/70">Search</span>
              <input name="q" defaultValue={q} placeholder={corporate ? "Name, mobile, team, company or employee ID" : "Reg. no, name, mobile, city or team"} className={`${selectCls} w-full`} />
            </label>
            <button type="submit" className="rounded-md bg-accent px-4 py-2 text-sm font-bold text-accent-foreground hover:bg-accent-hover">
              Show
            </button>
            {(q || status !== "active" || sort !== "registered") && (
              <Link href={href({ q: "", status: "", sort: "" })} className="px-2 py-2 text-sm font-semibold text-foreground/60 hover:text-accent-ink">
                Clear
              </Link>
            )}
          </form>
        </div>

        {players.length === 0 ? (
          <p className="mt-6 rounded-xl border border-foreground/10 px-4 py-10 text-center text-sm text-foreground/60">
            {regs.length === 0 ? "No players have registered yet." : "No players match these filters."}
          </p>
        ) : (
          <div className="mt-5 overflow-x-auto rounded-xl border border-foreground/10 print:overflow-visible print:rounded-none print:border-0">
            <table className="w-full min-w-5xl whitespace-nowrap text-left text-sm print:min-w-0 print:whitespace-normal print:text-[10px]">
              <thead className="bg-foreground/5 text-xs uppercase tracking-wider text-foreground/60 print:bg-neutral-100">
                <tr>
                  <th className="px-3 py-2.5 text-right">#</th>
                  <th className="px-3 py-2.5">Player</th>
                  <th className="px-3 py-2.5">Type</th>
                  <th className="px-3 py-2.5">Batting</th>
                  <th className="px-3 py-2.5">Bowling</th>
                  <th className="px-3 py-2.5 text-right">Age</th>
                  {corporate ? <th className="px-3 py-2.5">Employee ID</th> : <th className="px-3 py-2.5">City / area</th>}
                  <th className="px-3 py-2.5">Team</th>
                  {t.jerseyEnabled && <th className="px-3 py-2.5">Jersey</th>}
                  <th className="px-3 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-foreground/10">
                {players.map((r) => (
                  <PlayerRow key={r.id} r={r} n={number.get(r.id)!} jersey={t.jerseyEnabled} corporate={corporate} />
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-3 text-xs text-foreground/60 print:hidden">
          # is the player&apos;s registration number. Confirm, reject or edit players on the{" "}
          <Link href={`/manage/tournaments/${t.id}`} className="font-semibold text-accent-ink hover:underline">tournament page</Link>.
        </p>
      </main>
    </>
  );
}

const selectCls =
  "rounded-md border border-foreground/15 bg-background px-3 py-2 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/30";

const STATUS_BADGE: Record<RegStatus, string> = {
  pending: "bg-accent/15 text-accent-ink",
  confirmed: "bg-green-600/15 text-green-700 dark:text-green-400",
  rejected: "bg-foreground/10 text-foreground/60",
};

function PlayerRow({ r, n, jersey: showJersey, corporate }: { r: Registration; n: number; jersey: boolean; corporate: boolean }) {
  const jersey = [r.jerseySize, r.jerseyName, r.jerseyNumber && `#${r.jerseyNumber}`].filter(Boolean).join(" · ");
  return (
    <tr className="break-inside-avoid align-middle hover:bg-foreground/3">
      <td className="px-3 py-2 text-right tabular-nums text-foreground/50">{n}</td>
      <td className="px-3 py-2">
        <div className="flex items-center gap-3">
          <a href={r.photoUrl} target="_blank" rel="noopener noreferrer" className="shrink-0" title="Open photo">
            {/* eslint-disable-next-line @next/next/no-img-element -- staff-only uploaded photo */}
            <img src={r.photoUrl} alt="" loading="lazy" className="h-11 w-11 rounded-full object-cover ring-1 ring-foreground/10 print:h-9 print:w-9" />
          </a>
          <div className="min-w-0">
            <p className="font-bold">
              {r.playerName}
              {r.isCaptain && <span className="ml-1.5 rounded bg-gold-soft px-1.5 py-0.5 text-[10px] font-bold uppercase text-gold-dark">C</span>}
            </p>
            <p className="text-xs text-foreground/60 print:text-[9px]">{r.phone}</p>
          </div>
        </div>
      </td>
      <td className="px-3 py-2 font-semibold">{r.playerRole || "—"}</td>
      <td className="px-3 py-2">{r.battingStyle || "—"}</td>
      <td className="px-3 py-2">{r.bowlingStyle || "—"}</td>
      <td className="px-3 py-2 text-right tabular-nums">{r.age ?? "—"}</td>
      {corporate ? (
        <>
          <td className="px-3 py-2 font-mono">{r.employeeId || "—"}</td>
          <td className="px-3 py-2">
            <span className="font-semibold">{r.teamName || "—"}</span>
            {r.companyName && <span className="block text-xs text-foreground/60">{r.companyName}</span>}
          </td>
        </>
      ) : (
        <>
          <td className="px-3 py-2">{r.city || "—"}</td>
          <td className="px-3 py-2">{r.previousTeam || "—"}</td>
        </>
      )}
      {showJersey && <td className="whitespace-nowrap px-3 py-2">{jersey || "—"}</td>}
      <td className="px-3 py-2">
        <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-bold ${STATUS_BADGE[r.status]}`}>{REG_STATUS_LABELS[r.status]}</span>
      </td>
    </tr>
  );
}

function Chip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={active ? "page" : undefined}
      className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${active ? "border-accent bg-accent text-accent-foreground" : "border-foreground/15 hover:bg-foreground/5"}`}
    >
      {children}
    </Link>
  );
}

const ROLE_ORDER = new Map<string, number>(PLAYER_ROLES.map((r, i) => [r, i]));

function sorter(sort: Sort, number: Map<string, number>) {
  const byNumber = (a: Registration, b: Registration) => number.get(a.id)! - number.get(b.id)!;
  switch (sort) {
    case "name":
      return (a: Registration, b: Registration) => a.playerName.localeCompare(b.playerName, "en", { sensitivity: "base" }) || byNumber(a, b);
    case "type":
      return (a: Registration, b: Registration) => (ROLE_ORDER.get(a.playerRole) ?? 99) - (ROLE_ORDER.get(b.playerRole) ?? 99) || byNumber(a, b);
    case "age":
      return (a: Registration, b: Registration) => (a.age ?? 999) - (b.age ?? 999) || byNumber(a, b);
    default:
      return byNumber;
  }
}
