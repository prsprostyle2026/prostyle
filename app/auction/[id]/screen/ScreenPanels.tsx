"use client";

import type { AuctionState } from "@/lib/auction";
import { RETAINED_LABELS, squadOf, topBuys } from "@/lib/auction-rules";
import { points } from "@/lib/tournament-options";
import RoleBalance from "../RoleBalance";
import TeamLogo from "../TeamLogo";

// What the big screen shows between players, when the auctioneer picks something other than the live auction.

export function Sponsor({ url }: { url: string | null }) {
  if (!url) return null;
  return (
    <div className="mt-10 flex flex-col items-center gap-3">
      <p className="text-xs font-bold uppercase tracking-[0.4em] text-white/50">Sponsored by</p>
      {/* eslint-disable-next-line @next/next/no-img-element -- uploaded sponsor logo */}
      <img src={url} alt="Sponsor" className="max-h-40 max-w-[min(24rem,80vw)] rounded-2xl bg-white object-contain p-4" />
    </div>
  );
}

export function BreakPanel({ s }: { s: AuctionState }) {
  return (
    <div className="text-center">
      <p className="text-sm font-bold uppercase tracking-[0.4em] text-gold-light">Auction paused</p>
      <p className="mt-4 break-words text-4xl font-black uppercase italic tracking-tight sm:text-7xl">{s.breakText || "Back soon"}</p>
      <Sponsor url={s.sponsorUrl} />
    </div>
  );
}

export function TopPanel({ s }: { s: AuctionState }) {
  const top = topBuys(s).slice(0, 5);
  const spenders = [...s.teams].sort((a, b) => b.spent - a.spent).slice(0, 5);
  const team = (id: string | null) => s.teams.find((t) => t.id === id);
  return (
    <div className="grid w-full max-w-7xl gap-8 lg:grid-cols-[3fr_2fr]">
      <section>
        <h2 className="text-xl font-black uppercase tracking-[0.2em] text-gold-light sm:text-2xl">Top buys</h2>
        <ol className="mt-4 space-y-3">
          {top.map((p, i) => (
            <li key={p.id} className={`flex items-center gap-4 rounded-2xl p-3 ring-1 ${i === 0 ? "bg-gold text-neutral-950 ring-gold" : "bg-white/5 ring-white/10"}`}>
              <span className="w-8 text-center text-2xl font-black tabular-nums">{i + 1}</span>
              {/* eslint-disable-next-line @next/next/no-img-element -- private uploaded photo */}
              <img src={p.photoUrl} alt="" className="h-16 w-16 shrink-0 rounded-xl object-cover" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-lg font-black sm:text-2xl">{p.name}</span>
                <span className="block truncate text-sm opacity-75">{team(p.teamId)?.name}</span>
              </span>
              <span className="shrink-0 text-lg font-black tabular-nums sm:text-3xl">{points(p.price ?? 0)}</span>
            </li>
          ))}
          {top.length === 0 && <li className="rounded-2xl bg-white/5 px-4 py-10 text-center text-white/60">No players sold yet</li>}
        </ol>
      </section>
      <section>
        <h2 className="text-xl font-black uppercase tracking-[0.2em] text-gold-light sm:text-2xl">Biggest spenders</h2>
        <ol className="mt-4 space-y-3">
          {spenders.map((t) => (
            <li key={t.id} className="flex items-center gap-4 rounded-2xl bg-white/5 p-3 ring-1 ring-white/10">
              <TeamLogo name={t.name} url={t.logoUrl} size={48} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-lg font-bold">{t.name}</span>
                <span className="block text-sm text-white/60">{t.squad} players</span>
              </span>
              <span className="shrink-0 text-xl font-black tabular-nums">{points(t.spent)}</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

export function SquadsPanel({ s }: { s: AuctionState }) {
  return (
    <div className="w-full self-start">
      <h2 className="text-center text-2xl font-black uppercase italic tracking-tight text-gold-light sm:text-4xl">The squads</h2>
      <ul className="mt-5 grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,15rem),1fr))]">
        {s.teams.map((t) => (
          <li key={t.id} className="rounded-2xl bg-white/5 p-3 ring-1 ring-white/10">
            <div className="flex items-center gap-3 border-b border-white/10 pb-2">
              <TeamLogo name={t.name} url={t.logoUrl} size={40} />
              <div className="min-w-0">
                <p className="truncate font-black">{t.name}</p>
                <p className="text-xs text-white/60">{t.squad} players · {points(t.purseLeft)} left</p>
              </div>
            </div>
            <ol className="mt-2 space-y-0.5 text-sm">
              {squadOf(s, t.id).map((p) => (
                <li key={p.id} className="flex justify-between gap-2">
                  <span className="truncate">
                    {p.name}
                    {p.retainedAs && <span className="ml-1 text-xs font-bold text-gold-light">({RETAINED_LABELS[p.retainedAs]})</span>}
                  </span>
                  <span className="shrink-0 tabular-nums text-white/60">{(p.price ?? 0).toLocaleString("en-IN")}</span>
                </li>
              ))}
            </ol>
            <RoleBalance s={s} teamId={t.id} className="mt-2 text-xs text-white/50" />
          </li>
        ))}
      </ul>
    </div>
  );
}
