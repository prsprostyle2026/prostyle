"use client";

import { useEffect, useState } from "react";
import type { AuctionPlayer, AuctionState, AuctionTeam } from "@/lib/auction";
import { points } from "@/lib/tournament-options";
import TeamLogo from "../TeamLogo";
import TeamView from "../TeamView";

const POLL_MS = 1500;

// What the room sees on a projector or TV: the player on the block and the bid, or the last
// result, with every team's purse along the bottom. Updates itself.
export default function AuctionScreen({ initial }: { initial: AuctionState }) {
  const [s, setS] = useState(initial);
  const [offline, setOffline] = useState(false);
  // Team shown full screen, and who was on the block when it was opened.
  const [viewing, setViewing] = useState<{ teamId: string; playerId: string | null } | null>(null);

  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      try {
        const res = await fetch(`/auction/${initial.tournamentId}/state`, { cache: "no-store" });
        if (res.ok) {
          const next = (await res.json()) as AuctionState;
          if (!stop) setS((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
          setOffline(false);
        } else {
          setOffline(true);
        }
      } catch {
        setOffline(true);
      }
      if (!stop) timer = setTimeout(tick, POLL_MS);
    };
    timer = setTimeout(tick, POLL_MS);
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [initial.tournamentId]);

  const team = (id: string | null | undefined) => s.teams.find((t) => t.id === id) ?? null;
  const current = s.players.find((p) => p.id === s.currentId) ?? null;
  const leader = team(s.bid?.teamId);
  const last = s.players.find((p) => p.id === s.lastResultId) ?? null;
  const sold = s.players.filter((p) => p.status === "sold");
  const left = s.players.filter((p) => p.status === "available").length;
  const recent = [...sold].sort((a, b) => (b.soldAt ?? "").localeCompare(a.soldAt ?? "")).slice(0, 5);

  // The room mustn't miss the bidding: the team view gives way when the next player comes up.
  const viewedTeam = viewing && (s.currentId === null || s.currentId === viewing.playerId) ? viewing.teamId : null;
  if (viewing && !viewedTeam) setViewing(null); // closed for good, not just while bidding

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-neutral-950 text-white">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(212,161,42,0.22),transparent_55%)]" />

      {viewedTeam && <TeamView s={s} teamId={viewedTeam} onClose={() => setViewing(null)} />}

      <header className="relative flex items-center justify-between gap-4 border-b border-white/10 px-8 py-4">
        <div className="flex min-w-0 items-center gap-4">
          <span className="flex items-center gap-2 rounded-full bg-red-600 px-3 py-1 text-xs font-black uppercase tracking-[0.2em]">
            <span className="h-2 w-2 animate-pulse rounded-full bg-white" /> Live auction
          </span>
          <p className="truncate text-2xl font-black uppercase italic tracking-tight text-gold-light">{s.tournamentName}</p>
        </div>
        <div className="flex shrink-0 items-center gap-6 text-sm text-white/70">
          <span><span className="text-lg font-black text-white tabular-nums">{sold.length}</span> sold</span>
          <span><span className="text-lg font-black text-white tabular-nums">{left}</span> to go</span>
          {offline && <span className="rounded bg-danger px-2 py-0.5 font-bold text-white">Reconnecting…</span>}
          <button
            type="button"
            onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {})}
            className="rounded-lg border border-white/20 px-3 py-1.5 text-xs font-semibold hover:bg-white/10"
          >
            Full screen
          </button>
        </div>
      </header>

      <main className="relative flex flex-1 items-center justify-center px-8 py-8">
        {current ? (
          <OnTheBlock p={current} s={s} leader={leader} />
        ) : last ? (
          <Result p={last} team={team(last.teamId)} />
        ) : (
          <div className="text-center">
            <p className="text-sm font-bold uppercase tracking-[0.4em] text-gold-light">Player auction</p>
            <p className="mt-4 text-6xl font-black uppercase italic tracking-tight">Starting soon</p>
            <p className="mt-4 text-xl text-white/60">{s.players.length} players · {s.teams.length} teams · {points(s.settings.purse)} purse each</p>
          </div>
        )}
      </main>

      {!current && recent.length > 0 && (
        <div className="relative mx-8 mb-4 flex items-center gap-4 overflow-hidden rounded-xl bg-white/5 px-4 py-2 text-sm ring-1 ring-white/10">
          <span className="shrink-0 text-xs font-black uppercase tracking-[0.2em] text-gold-light">Recent</span>
          <div className="flex min-w-0 gap-6 overflow-hidden whitespace-nowrap">
            {recent.map((p) => {
              const t = team(p.teamId);
              return (
                <span key={p.id} className="flex items-center gap-2">
                  {t && <TeamLogo name={t.name} url={t.logoUrl} size={22} />}
                  <span className="font-semibold">{p.name}</span>
                  <span className="text-white/60">{points(p.price ?? 0)}</span>
                </span>
              );
            })}
          </div>
        </div>
      )}

      <footer
        className="relative grid gap-2 border-t border-white/10 bg-black/40 p-4"
        style={{ gridTemplateColumns: `repeat(${Math.min(Math.max(s.teams.length, 1), 8)}, minmax(0, 1fr))` }}
      >
        {s.teams.map((t) => {
          const lead = leader?.id === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setViewing({ teamId: t.id, playerId: s.currentId })}
              title={`See ${t.name}'s players`}
              className={`flex items-center gap-3 rounded-xl px-3 py-2 text-left transition ${lead ? "bg-gold text-neutral-950 shadow-lg shadow-gold/30" : "bg-white/5 hover:bg-white/10"}`}
            >
              <TeamLogo name={t.name} url={t.logoUrl} size={40} />
              <span className="block min-w-0 flex-1">
                <span className="block truncate text-sm font-bold">{t.name}</span>
                <span className="block text-sm font-black tabular-nums">{points(t.purseLeft)}</span>
                <span className={`mt-1 block h-1 overflow-hidden rounded-full ${lead ? "bg-black/20" : "bg-white/10"}`}>
                  <span className={`block h-full ${lead ? "bg-neutral-950" : "bg-gold"}`} style={{ width: `${Math.max(0, (t.purseLeft / s.settings.purse) * 100)}%` }} />
                </span>
                <span className="mt-0.5 block text-[11px] opacity-70">{t.squad}/{s.settings.maxSquad} players</span>
              </span>
            </button>
          );
        })}
      </footer>
    </div>
  );
}

function OnTheBlock({ p, s, leader }: { p: AuctionPlayer; s: AuctionState; leader: AuctionTeam | null }) {
  return (
    <div className="grid w-full max-w-7xl items-center gap-12 md:grid-cols-[minmax(0,28rem)_1fr]">
      <div className="relative">
        <div aria-hidden="true" className="absolute -inset-3 rounded-[2rem] bg-gradient-to-br from-gold via-gold/40 to-transparent opacity-70 blur-xl" />
        {/* eslint-disable-next-line @next/next/no-img-element -- private uploaded photo */}
        <img src={p.photoUrl} alt="" className="relative aspect-[4/5] w-full rounded-3xl object-cover ring-4 ring-gold" />
        {p.status === "unsold" && (
          <span className="absolute left-4 top-4 rounded-full bg-black/70 px-3 py-1 text-xs font-bold uppercase tracking-widest">2nd round</span>
        )}
      </div>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-3">
          {p.regNo !== null && (
            <span className="rounded-xl bg-white px-4 py-1 text-2xl font-black tabular-nums text-neutral-950" title="Registration number">#{p.regNo}</span>
          )}
          <span className="inline-block rounded-full bg-gold px-4 py-1.5 text-sm font-black uppercase tracking-[0.2em] text-neutral-950">{p.role}</span>
        </div>
        <h1 className="mt-5 text-6xl font-black uppercase italic leading-[0.95] tracking-tight lg:text-8xl">{p.name}</h1>
        <dl className="mt-6 grid max-w-2xl grid-cols-2 gap-4">
          <Stat label="Batting">{p.batting}</Stat>
          <Stat label="Bowling">{p.bowling}</Stat>
          {p.city && <Stat label="City">{p.city}</Stat>}
          {p.previousTeam && <Stat label="Played for">{p.previousTeam}</Stat>}
        </dl>
        {p.achievements && <p className="mt-5 line-clamp-2 max-w-2xl text-lg text-white/70">{p.achievements}</p>}
        <div className="mt-8 flex items-center gap-6 rounded-3xl bg-white/[0.06] p-6 ring-1 ring-white/15">
          {leader ? <TeamLogo name={leader.name} url={leader.logoUrl} size={96} /> : (
            <span className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full border-2 border-dashed border-white/25 text-xs font-bold uppercase tracking-widest text-white/40">
              Bid?
            </span>
          )}
          <div className="min-w-0">
            <p className="text-sm font-bold uppercase tracking-[0.3em] text-gold-light">{s.bid ? "Current bid" : "Base price"}</p>
            <p key={s.bid?.amount ?? 0} className="animate-[pulse_0.7s_ease-out_1] text-7xl font-black tabular-nums leading-tight lg:text-8xl">
              {points(s.bid?.amount ?? s.settings.basePrice)}
            </p>
            <p className="truncate text-3xl font-bold">{leader ? leader.name : "Waiting for the first bid"}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function Result({ p, team }: { p: AuctionPlayer; team: AuctionTeam | null }) {
  const sold = p.status === "sold";
  return (
    <div className="flex flex-col items-center text-center">
      <div className="flex items-center gap-10">
        {/* eslint-disable-next-line @next/next/no-img-element -- private uploaded photo */}
        <img src={p.photoUrl} alt="" className={`h-64 w-64 rounded-full object-cover ring-8 ${sold ? "ring-green-500" : "ring-white/20 grayscale"}`} />
        {sold && team && (
          <>
            <span className="text-6xl font-black text-gold-light">→</span>
            <TeamLogo name={team.name} url={team.logoUrl} size={256} className="ring-8 ring-gold" />
          </>
        )}
      </div>
      <p className="mt-8 text-6xl font-black uppercase italic tracking-tight">
        {p.regNo !== null && <span className="mr-4 text-white/50 not-italic tabular-nums">#{p.regNo}</span>}
        {p.name}
      </p>
      {sold ? (
        <>
          <p className="mt-6 -rotate-2 rounded-2xl bg-green-600 px-12 py-3 text-7xl font-black uppercase tracking-[0.2em] shadow-2xl shadow-green-600/40">Sold</p>
          <p className="mt-6 text-4xl font-bold">
            to {team?.name} for <span className="text-gold-light tabular-nums">{points(p.price ?? 0)}</span>
          </p>
        </>
      ) : (
        <p className="mt-6 rounded-2xl bg-white/10 px-12 py-3 text-6xl font-black uppercase tracking-[0.2em] text-white/80">Unsold</p>
      )}
    </div>
  );
}

function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl bg-white/5 px-4 py-3 ring-1 ring-white/10">
      <dt className="text-[11px] font-bold uppercase tracking-[0.25em] text-white/50">{label}</dt>
      <dd className="mt-0.5 truncate text-xl font-semibold">{children}</dd>
    </div>
  );
}
