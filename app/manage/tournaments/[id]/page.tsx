import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { telHref } from "@/lib/contact";
import { rupees } from "@/lib/format";
import { PLAYER_ROLE_PLURALS, PLAYER_ROLES, REG_STATUS_LABELS } from "@/lib/tournament-options";
import { dateRange, getRegistrations, getTournament, type Registration } from "@/lib/tournaments";
import StaffBar from "../../../components/StaffBar";
import StatTiles from "../../../components/StatTiles";
import StatusBadge from "../../../tournaments/StatusBadge";
import TournamentForm from "../TournamentForm";
import DeleteTournamentButton from "./DeleteTournamentButton";
import RegistrationStatusForm from "./RegistrationStatusForm";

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
  const [t, regs] = await Promise.all([getTournament(id, { includeHidden: true }), getRegistrations(id)]);
  if (!t) notFound();
  const count = (s: Registration["status"]) => regs.filter((r) => r.status === s).length;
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
              {t.venue && ` · ${t.venue}`} · {t.entryFee > 0 ? `${rupees(t.entryFee)} per player` : "Free entry"}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge t={t} />
            {!t.published && <span className="rounded-full bg-foreground/10 px-3 py-1 text-xs font-bold uppercase tracking-wider">Hidden</span>}
            <Link href={`/tournaments/${t.id}`} className="rounded-lg border border-foreground/15 px-3 py-1.5 text-sm font-semibold hover:bg-foreground/5">
              View public page
            </Link>
          </div>
        </div>

        {sp.saved === "1" && (
          <p role="status" className="mt-4 rounded-xl border border-green-600/30 bg-green-600/10 p-3 text-sm font-semibold">
            Tournament saved.{t.published ? " It's on the public Our tournaments page." : " It's hidden from the public page."}
          </p>
        )}

        <StatTiles
          tiles={[
            { label: "Awaiting check", value: count("pending"), strong: count("pending") > 0 },
            { label: "Confirmed players", value: confirmed },
            { label: "Rejected", value: count("rejected") },
            { label: "Fees confirmed", value: rupees(confirmed * t.entryFee) },
          ]}
        />

        <details className="mt-6 rounded-xl border border-foreground/10">
          <summary className="cursor-pointer select-none px-4 py-3 text-sm font-bold">Edit tournament details, images and payment</summary>
          <div className="border-t border-foreground/10 p-4 sm:p-5">
            <TournamentForm key={`${t.name}|${t.bannerUrl}|${t.upiQrUrl}`} t={t} />
            {regs.length === 0 && <DeleteTournamentButton id={t.id} />}
          </div>
        </details>

        <div className="mt-8 flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-lg font-bold">Registrations ({regs.length})</h2>
          {regs.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <Link href={`/manage/tournaments/${t.id}/players`} className="rounded-lg bg-accent px-3 py-1.5 text-sm font-bold text-accent-foreground hover:bg-accent-hover">
                Players list
              </Link>
              <a href={`/manage/tournaments/${t.id}/export`} className="rounded-lg border border-foreground/15 px-3 py-1.5 text-sm font-semibold hover:bg-foreground/5">
                Download CSV
              </a>
            </div>
          )}
        </div>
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
              <RegistrationCard key={r.id} r={r} n={regs.indexOf(r) + 1} />
            ))}
          </ul>
        )}
      </main>
    </>
  );
}

function RegistrationCard({ r, n }: { r: Registration; n: number }) {
  const badge = { pending: "bg-accent text-accent-foreground", confirmed: "bg-green-600 text-white", rejected: "bg-foreground/10 text-foreground/70" }[r.status];
  return (
    <li className="rounded-xl border border-foreground/10 p-4">
      <div className="flex flex-wrap items-start gap-4">
        <a href={r.photoUrl} target="_blank" rel="noopener noreferrer" className="shrink-0" title="Open photo">
          {/* eslint-disable-next-line @next/next/no-img-element -- staff-only uploaded photo */}
          <img src={r.photoUrl} alt={`Photo of ${r.playerName}`} loading="lazy" className="h-20 w-20 rounded-lg object-cover ring-1 ring-foreground/10" />
        </a>
        <div className="min-w-0 flex-1 space-y-1 text-sm">
          <p className="text-base font-bold">
            <span className="text-foreground/40">{n}.</span> {r.playerName}
            <span className={`ml-2 inline-block rounded-full px-2.5 py-0.5 align-middle text-xs font-bold ${badge}`}>{REG_STATUS_LABELS[r.status]}</span>
          </p>
          <p className="flex flex-wrap gap-x-3 gap-y-1">
            <a href={telHref(r.phone)} className="font-semibold text-accent-ink hover:underline">{r.phone}</a>
            <a href={`https://wa.me/91${r.phone}`} target="_blank" rel="noopener noreferrer" className="text-accent-ink hover:underline">WhatsApp</a>
            <a href={`mailto:${r.email}`} className="break-all text-accent-ink hover:underline">{r.email}</a>
          </p>
          {r.playerRole && (
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="rounded bg-gold-soft px-2 py-0.5 text-xs font-bold uppercase tracking-wide text-gold-dark">{r.playerRole}</span>
              <span>{r.battingStyle}</span>
              <span className="text-foreground/40">·</span>
              <span>{r.bowlingStyle}</span>
              {r.age !== null && <><span className="text-foreground/40">·</span><span>Age {r.age}</span></>}
              {r.city && <><span className="text-foreground/40">·</span><span>{r.city}</span></>}
            </p>
          )}
          {(r.previousTeam || r.jerseySize) && (
            <p className="text-foreground/80">
              {r.previousTeam && <><span className="text-foreground/60">Team:</span> {r.previousTeam}</>}
              {r.previousTeam && r.jerseySize && <span className="text-foreground/40"> · </span>}
              {r.jerseySize && (
                <>
                  <span className="text-foreground/60">Jersey:</span> {r.jerseySize}
                  {(r.jerseyName || r.jerseyNumber) && ` (${[r.jerseyName, r.jerseyNumber].filter(Boolean).join(" #")})`}
                </>
              )}
            </p>
          )}
          {r.achievements && <p className="whitespace-pre-line rounded-md bg-foreground/3 px-2 py-1 text-foreground/80">{r.achievements}</p>}
          <p>
            <span className="text-foreground/60">UTR:</span> <span className="select-all font-mono font-semibold">{r.paymentRef || "—"}</span>
            <span className="text-foreground/40"> · </span>
            <a href={r.aadhaarUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-accent-ink hover:underline">
              View Aadhaar{r.aadhaarIsPdf ? " (PDF)" : ""}
            </a>
          </p>
          <p className="text-xs text-foreground/60">
            Registered {r.createdAt}
            {r.updatedBy && ` · ${REG_STATUS_LABELS[r.status]} by ${r.updatedBy}, ${r.updatedAt}`}
          </p>
          {r.statusNote && <p className="text-xs"><span className="text-foreground/60">Note:</span> {r.statusNote}</p>}
        </div>
      </div>
      <RegistrationStatusForm id={r.id} status={r.status} note={r.statusNote} />
    </li>
  );
}
