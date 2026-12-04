"use client";

import { useEffect, useState } from "react";
import type { AuctionState } from "@/lib/auction";
import { points } from "@/lib/tournament-options";

const POLL_MS = 1500;

// What the room sees: the player on the block and the bid, or the last result; every team's purse below.
export default function AuctionScreen({ initial }: { initial: AuctionState }) {
  const [s, setS] = useState(initial);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      try {
        const res = await fetch(`/auction/${initial.tournamentId}/state`, { cache: "no-store" });
        if (res.ok) {
          const next = (await res.json()) as AuctionState;
          if (!stop) setS((old) => (old.version === next.version && old.teams.length === next.teams.length ? old : next));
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

  const current = s.players.find((p) => p.id === s.currentId) ?? null;
  const leader = s.bid ? s.teams.find((t) => t.id === s.bid!.teamId) : null;
  const last = s.players.find((p) => p.id === s.lastResultId) ?? null;
  const lastTeam = last?.teamId ? s.teams.find((t) => t.id === last.teamId) : null;
  const sold = s.players.filter((p) => p.status === "sold").length;
  const left = s.players.filter((p) => p.status === "available").length;

  return (
    <div className="flex min-h-screen flex-col bg-neutral-950 text-white">
      <header className="flex items-center justify-between gap-4 border-b border-white/10 px-6 py-4">
        <p className="truncate text-xl font-black uppercase italic tracking-tight text-gold-light sm:text-2xl">{s.tournamentName}: player auction</p>
        <p className="shrink-0 text-sm text-white/60">
          {sold} sold · {left} to go
          {offline && <span className="ml-3 rounded bg-danger px-2 py-0.5 font-bold text-white">Reconnecting…</span>}
        </p>
      </header>

      <main className="flex flex-1 items-center justify-center p-6">
        {current ? (
          <div className="grid w-full max-w-6xl items-center gap-10 md:grid-cols-[minmax(0,26rem)_1fr]">
            {/* eslint-disable-next-line @next/next/no-img-element -- private uploaded photo */}
            <img src={current.photoUrl} alt="" className="aspect-[4/5] w-full rounded-3xl object-cover ring-4 ring-gold/60" />
            <div>
              <p className="inline-block rounded-full bg-gold px-4 py-1 text-sm font-black uppercase tracking-widest text-neutral-950">{current.role}</p>
              <p className="mt-4 text-5xl font-black uppercase italic leading-none tracking-tight lg:text-7xl">{current.name}</p>
              <p className="mt-3 text-2xl text-white/80">{current.batting} · {current.bowling}</p>
              {(current.city || current.previousTeam) && <p className="mt-1 text-xl text-white/60">{[current.city, current.previousTeam].filter(Boolean).join(" · ")}</p>}
              {current.achievements && <p className="mt-3 line-clamp-3 text-lg text-white/70">{current.achievements}</p>}
              <div className="mt-8 rounded-2xl border border-white/15 bg-white/5 p-6">
                <p className="text-sm font-bold uppercase tracking-[0.3em] text-gold-light">{s.bid ? "Current bid" : "Base price"}</p>
                <p key={s.bid?.amount ?? 0} className="mt-1 animate-[pulse_0.6s_ease-out_1] text-6xl font-black tabular-nums lg:text-8xl">
                  {points(s.bid?.amount ?? s.settings.basePrice)}
                </p>
                <p className="mt-2 text-3xl font-bold">{leader ? leader.name : "Waiting for the first bid"}</p>
              </div>
            </div>
          </div>
        ) : last ? (
          <div className="text-center">
            {/* eslint-disable-next-line @next/next/no-img-element -- private uploaded photo */}
            <img src={last.photoUrl} alt="" className="mx-auto h-56 w-56 rounded-full object-cover ring-4 ring-white/20" />
            <p className="mt-6 text-5xl font-black uppercase italic">{last.name}</p>
            {last.status === "sold" ? (
              <>
                <p className="mt-6 inline-block -rotate-3 rounded-xl bg-green-600 px-10 py-3 text-6xl font-black uppercase tracking-widest">Sold</p>
                <p className="mt-6 text-4xl font-bold">
                  to {lastTeam?.name} for <span className="text-gold-light">{points(last.price ?? 0)}</span>
                </p>
              </>
            ) : (
              <p className="mt-6 inline-block rounded-xl bg-white/15 px-10 py-3 text-5xl font-black uppercase tracking-widest text-white/80">Unsold</p>
            )}
          </div>
        ) : (
          <p className="text-4xl font-black uppercase italic text-white/50">Auction starting soon</p>
        )}
      </main>

      <footer className="grid gap-2 border-t border-white/10 p-4" style={{ gridTemplateColumns: `repeat(${Math.min(Math.max(s.teams.length, 1), 6)}, minmax(0, 1fr))` }}>
        {s.teams.map((t) => (
          <div key={t.id} className={`rounded-xl px-3 py-2 ${leader?.id === t.id ? "bg-gold text-neutral-950" : "bg-white/5"}`}>
            <p className="truncate font-bold">{t.name}</p>
            <p className="text-sm tabular-nums opacity-80">
              {points(t.purseLeft)} · {t.squad}/{s.settings.maxSquad}
            </p>
          </div>
        ))}
      </footer>
    </div>
  );
}
