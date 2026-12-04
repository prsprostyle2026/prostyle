"use client";

import { useMemo, useState, useTransition } from "react";
import type { AuctionPlayer, AuctionState } from "@/lib/auction";
import { PLAYER_ROLE_PLURALS, PLAYER_ROLES, points } from "@/lib/tournament-options";
import { placeBid, putOnBlock, sellPlayer, undoBid, undoResult, unsoldPlayer, withdrawPlayer, type AuctionResult } from "../actions";

// The auctioneer's screen: put players on the block, record each team's bid, then sold or unsold.
export default function AuctionConsole({ s }: { s: AuctionState }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [custom, setCustom] = useState("");
  const run = (fn: () => Promise<AuctionResult>, after?: () => void) =>
    start(async () => {
      const r = await fn();
      setError(r?.error ?? "");
      if (!r) after?.();
    });

  const id = s.tournamentId;
  const current = s.players.find((p) => p.id === s.currentId) ?? null;
  const teamName = (tid: string | null) => s.teams.find((t) => t.id === tid)?.name ?? "—";
  const leader = s.bid ? s.teams.find((t) => t.id === s.bid!.teamId) : null;
  const available = s.players.filter((p) => p.status === "available");
  const unsold = s.players.filter((p) => p.status === "unsold");
  const customBid = custom ? Number(custom) : undefined;
  const bidAmount = customBid ?? s.nextBid;

  return (
    <div className="mt-6 space-y-8">
      {error && (
        <p role="alert" className="rounded-lg border border-danger/30 bg-danger/5 px-4 py-3 text-sm font-semibold text-danger">
          {error}
        </p>
      )}

      {current ? (
        <section aria-label="Player on the block" className="grid gap-6 rounded-2xl border-2 border-accent p-4 sm:p-6 lg:grid-cols-[minmax(0,22rem)_1fr]">
          <PlayerProfile p={current} />
          <div className="space-y-4">
            <div className="rounded-xl bg-neutral-950 p-5 text-white">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold-light">{s.bid ? "Current bid" : "Opening bid"}</p>
              <p className="mt-1 text-4xl font-black tabular-nums sm:text-5xl">{points(s.bid?.amount ?? s.settings.basePrice)}</p>
              <p className="mt-1 text-lg font-bold">{leader ? leader.name : "No bids yet"}</p>
            </div>

            <div>
              <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
                <p className="text-sm font-bold">
                  Tap the team that bids: {customBid ? "custom amount" : "next bid"} <span className="tabular-nums">{points(bidAmount)}</span>
                </p>
                <label className="flex items-center gap-2 text-xs font-medium text-foreground/70">
                  Custom bid
                  <input
                    type="number"
                    min={s.nextBid}
                    step={1}
                    value={custom}
                    onChange={(e) => setCustom(e.target.value)}
                    placeholder={String(s.nextBid)}
                    className="w-28 rounded-md border border-foreground/15 bg-background px-2 py-1.5 text-sm outline-none focus:border-accent"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
                {s.teams.map((t) => {
                  const leading = s.bid?.teamId === t.id;
                  const why = leading ? "Highest bidder" : t.full ? "Squad full" : t.maxBid < bidAmount ? `Max ${points(t.maxBid)}` : "";
                  return (
                    <button
                      key={t.id}
                      type="button"
                      disabled={pending || why !== ""}
                      onClick={() => run(() => placeBid(id, t.id, customBid), () => setCustom(""))}
                      className={`rounded-xl border-2 p-3 text-left transition disabled:cursor-not-allowed ${
                        leading ? "border-green-600 bg-green-600/10" : "border-foreground/15 hover:border-accent hover:bg-accent/10 disabled:opacity-50"
                      }`}
                    >
                      <span className="block truncate font-bold">{t.name}</span>
                      <span className="block text-xs text-foreground/60">
                        {points(t.purseLeft)} left · {t.squad}/{s.settings.maxSquad}
                      </span>
                      <span className={`mt-1 block text-xs font-semibold ${leading ? "text-green-700 dark:text-green-400" : why ? "text-danger" : "text-accent-ink"}`}>
                        {why || `Bid ${points(bidAmount)}`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={pending || !s.bid}
                onClick={() => {
                  if (confirm(`Sell ${current.name} to ${leader?.name} for ${points(s.bid!.amount)}?`)) run(() => sellPlayer(id));
                }}
                className="rounded-lg bg-green-600 px-6 py-3 text-base font-black uppercase tracking-wider text-white hover:bg-green-700 disabled:opacity-50"
              >
                Sold{leader ? ` to ${leader.name}` : ""}
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={() => {
                  if (confirm(`Mark ${current.name} unsold?${s.bid ? " The bids will be cleared." : ""}`)) run(() => unsoldPlayer(id));
                }}
                className="rounded-lg bg-neutral-800 px-5 py-3 text-sm font-bold uppercase tracking-wider text-white hover:bg-neutral-700 disabled:opacity-50"
              >
                Unsold
              </button>
              <button
                type="button"
                disabled={pending || !s.bid}
                onClick={() => run(() => undoBid(id))}
                className="rounded-lg border border-foreground/15 px-4 py-3 text-sm font-semibold hover:bg-foreground/5 disabled:opacity-50"
              >
                Undo last bid
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={() => {
                  if (confirm(`Take ${current.name} off the block without a result?`)) run(() => withdrawPlayer(id));
                }}
                className="rounded-lg px-4 py-3 text-sm font-semibold text-foreground/60 hover:bg-foreground/5 disabled:opacity-50"
              >
                Take off block
              </button>
            </div>
          </div>
        </section>
      ) : (
        <NextPlayer s={s} available={available} unsold={unsold} pending={pending} run={run} />
      )}

      <Squads s={s} pending={pending} run={run} teamName={teamName} />
    </div>
  );
}

function PlayerProfile({ p }: { p: AuctionPlayer }) {
  return (
    <div className="flex gap-4 lg:block">
      {/* eslint-disable-next-line @next/next/no-img-element -- private uploaded photo */}
      <img src={p.photoUrl} alt={`Photo of ${p.name}`} className="h-32 w-32 shrink-0 rounded-xl object-cover ring-1 ring-foreground/10 lg:h-72 lg:w-full" />
      <div className="min-w-0 space-y-1 lg:mt-3">
        <p className="text-2xl font-black uppercase italic leading-tight">{p.name}</p>
        <p>
          <span className="rounded bg-gold-soft px-2 py-0.5 text-xs font-bold uppercase tracking-wide text-gold-dark">{p.role}</span>
          {p.status === "unsold" && <span className="ml-2 rounded bg-foreground/10 px-2 py-0.5 text-xs font-bold">2nd round</span>}
        </p>
        <p className="text-sm">{p.batting} · {p.bowling}</p>
        {(p.city || p.previousTeam) && <p className="text-sm text-foreground/70">{[p.city, p.previousTeam].filter(Boolean).join(" · ")}</p>}
        {p.achievements && <p className="whitespace-pre-line text-sm text-foreground/80">{p.achievements}</p>}
      </div>
    </div>
  );
}

function NextPlayer({ s, available, unsold, pending, run }: {
  s: AuctionState;
  available: AuctionPlayer[];
  unsold: AuctionPlayer[];
  pending: boolean;
  run: (fn: () => Promise<AuctionResult>) => void;
}) {
  const [role, setRole] = useState("");
  const [q, setQ] = useState("");
  const [showUnsold, setShowUnsold] = useState(false);
  const list = showUnsold ? unsold : available;
  const shown = useMemo(
    () => list.filter((p) => (!role || p.role === role) && (!q || p.name.toLowerCase().includes(q.toLowerCase()))),
    [list, role, q],
  );
  const last = s.players.find((p) => p.id === s.lastResultId);
  const lastTeam = last?.teamId ? s.teams.find((t) => t.id === last.teamId) : null;

  return (
    <section aria-label="Next player" className="space-y-4 rounded-2xl border border-foreground/10 p-4 sm:p-6">
      {last && (
        <p className={`rounded-lg px-4 py-3 text-sm font-semibold ${last.status === "sold" ? "bg-green-600/10 text-green-800 dark:text-green-300" : "bg-foreground/5"}`}>
          Last: {last.name} {last.status === "sold" ? `sold to ${lastTeam?.name} for ${points(last.price ?? 0)}` : "unsold"}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={pending || available.length === 0}
          onClick={() => run(() => putOnBlock(s.tournamentId, null, "available"))}
          className="rounded-lg bg-accent px-5 py-3 text-sm font-black uppercase tracking-wider text-accent-foreground hover:bg-accent-hover disabled:opacity-50"
        >
          Random next player ({available.length} left)
        </button>
        <button
          type="button"
          disabled={pending || unsold.length === 0}
          onClick={() => run(() => putOnBlock(s.tournamentId, null, "unsold"))}
          className="rounded-lg border border-foreground/15 px-4 py-3 text-sm font-bold hover:bg-foreground/5 disabled:opacity-50"
        >
          Random unsold player ({unsold.length})
        </button>
      </div>
      {available.length === 0 && unsold.length === 0 && (
        <p className="text-sm font-semibold text-green-700 dark:text-green-400">Every player has been sold. The auction is complete.</p>
      )}

      <div className="space-y-2 border-t border-foreground/10 pt-4">
        <p className="text-sm font-bold">Or pick a player</p>
        <div className="flex flex-wrap gap-2">
          <Chip active={!showUnsold} onClick={() => setShowUnsold(false)}>Not auctioned ({available.length})</Chip>
          <Chip active={showUnsold} onClick={() => setShowUnsold(true)}>Unsold ({unsold.length})</Chip>
          <span className="mx-1 border-l border-foreground/15" />
          {["", ...PLAYER_ROLES].map((r) => (
            <Chip key={r || "all"} active={role === r} onClick={() => setRole(r)}>
              {r ? PLAYER_ROLE_PLURALS[r] : "All types"}
            </Chip>
          ))}
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name"
            aria-label="Search players"
            className="min-w-40 flex-1 rounded-md border border-foreground/15 bg-background px-3 py-1.5 text-sm outline-none focus:border-accent sm:max-w-xs"
          />
        </div>
        {shown.length === 0 ? (
          <p className="py-6 text-center text-sm text-foreground/60">No players here.</p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((p) => (
              <li key={p.id} className="flex items-center gap-3 rounded-lg border border-foreground/10 p-2">
                {/* eslint-disable-next-line @next/next/no-img-element -- private uploaded photo */}
                <img src={p.photoUrl} alt="" loading="lazy" className="h-11 w-11 shrink-0 rounded-full object-cover" />
                <div className="min-w-0 flex-1 text-sm">
                  <p className="truncate font-bold">{p.name}</p>
                  <p className="truncate text-xs text-foreground/60">{p.role}</p>
                </div>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => run(() => putOnBlock(s.tournamentId, p.id))}
                  className="shrink-0 rounded-md border border-foreground/15 px-3 py-1.5 text-xs font-bold hover:border-accent hover:bg-accent/10 disabled:opacity-50"
                >
                  Put up
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function Squads({ s, pending, run, teamName }: {
  s: AuctionState;
  pending: boolean;
  run: (fn: () => Promise<AuctionResult>) => void;
  teamName: (id: string | null) => string;
}) {
  const undo = (p: AuctionPlayer) => {
    const what = p.status === "sold" ? `the sale of ${p.name} to ${teamName(p.teamId)} for ${points(p.price ?? 0)}` : `${p.name} being unsold`;
    if (confirm(`Undo ${what}? The player goes back into the pool.`)) run(() => undoResult(s.tournamentId, p.id));
  };
  const unsold = s.players.filter((p) => p.status === "unsold");
  return (
    <section aria-label="Squads" className="space-y-3">
      <h2 className="text-lg font-bold">Squads</h2>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {s.teams.map((t) => {
          const squad = s.players
            .filter((p) => p.status === "sold" && p.teamId === t.id)
            .sort((a, b) => (a.soldAt ?? "").localeCompare(b.soldAt ?? ""));
          return (
            <li key={t.id} className="rounded-xl border border-foreground/10 p-3">
              <p className="font-bold">{t.name}</p>
              <p className="text-xs text-foreground/60">
                {t.squad}/{s.settings.maxSquad} players{t.squad < s.settings.minSquad ? ` (needs ${s.settings.minSquad})` : ""} · spent {points(t.spent)} ·{" "}
                <span className="font-semibold text-foreground">{points(t.purseLeft)} left</span>
              </p>
              {squad.length > 0 && (
                <ol className="mt-2 space-y-1 text-sm">
                  {squad.map((p) => (
                    <li key={p.id} className="flex items-center gap-2">
                      <span className="min-w-0 flex-1 truncate">
                        {p.name} <span className="text-xs text-foreground/50">{p.role}</span>
                      </span>
                      <span className="tabular-nums font-semibold">{points(p.price ?? 0)}</span>
                      <button type="button" disabled={pending} onClick={() => undo(p)} title="Undo this sale" className="text-xs text-foreground/50 hover:text-danger">
                        Undo
                      </button>
                    </li>
                  ))}
                </ol>
              )}
            </li>
          );
        })}
      </ul>
      {unsold.length > 0 && (
        <p className="text-sm text-foreground/70">
          <span className="font-semibold">Unsold ({unsold.length}):</span>{" "}
          {unsold.map((p, i) => (
            <span key={p.id}>
              {i > 0 && ", "}
              {p.name}{" "}
              <button type="button" disabled={pending} onClick={() => undo(p)} className="text-xs text-foreground/50 hover:text-danger">(undo)</button>
            </span>
          ))}
        </p>
      )}
    </section>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-full border px-3 py-1 text-xs font-semibold ${active ? "border-accent bg-accent text-accent-foreground" : "border-foreground/15 hover:bg-foreground/5"}`}
    >
      {children}
    </button>
  );
}
