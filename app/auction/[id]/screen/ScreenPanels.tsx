"use client";

import type { AuctionState, AuctionTeam } from "@/lib/auction";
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

// The team the auctioneer clicked: its purse and every player. Nobody can scroll a projector, so from laptop size up
// the page is one screen high (see AuctionScreen), the rows share the height that's left and text follows the row (cqh),
// so even a full squad of 40 fits. Phones scroll.
export function TeamPanel({ s, t }: { s: AuctionState; t: AuctionTeam }) {
  const squad = squadOf(s, t.id);
  const cols = squad.length <= 12 ? 3 : squad.length <= 24 ? 4 : 5;
  const rows = Math.max(1, Math.ceil(squad.length / cols));
  return (
    <section
      aria-label={`${t.name}: players and purse`}
      className="w-full max-w-[110rem] lg:flex lg:h-full lg:flex-col lg:justify-center"
      style={{ "--cols": `repeat(${cols}, minmax(0, 1fr))`, "--most": `calc(${rows} * max(7rem, 10vh))` } as React.CSSProperties}
    >
      <div className="flex shrink-0 flex-col items-center gap-4 lg:flex-row lg:gap-6">
        <TeamLogo name={t.name} url={t.logoUrl} size={96} className="ring-4 ring-gold" />
        <div className="min-w-0 flex-1 text-center lg:text-left">
          <h1 className={`line-clamp-2 break-words pr-2 font-black uppercase italic leading-none tracking-tight ${t.name.length > 20 ? "text-2xl xl:text-3xl" : "text-3xl xl:text-5xl"}`}>{t.name}</h1>
          <RoleBalance s={s} teamId={t.id} className="mt-2 justify-center gap-x-4 text-base text-white/75 lg:justify-start" />
        </div>
        <dl className="grid w-full shrink-0 grid-cols-2 gap-2 sm:grid-cols-3 lg:w-auto">
          <div className="col-span-2 rounded-2xl bg-gold px-5 py-3 text-neutral-950 sm:col-span-1">
            <dt className="text-xs font-bold uppercase tracking-[0.2em] opacity-70">Purse left</dt>
            <dd className="whitespace-nowrap text-2xl font-black tabular-nums xl:text-3xl">{points(t.purseLeft)}</dd>
          </div>
          <div className="rounded-2xl bg-white/5 px-5 py-3 ring-1 ring-white/10">
            <dt className="text-xs font-bold uppercase tracking-[0.2em] text-white/50">Spent</dt>
            <dd className="whitespace-nowrap text-xl font-black tabular-nums sm:text-2xl xl:text-3xl">{points(t.spent)}</dd>
          </div>
          <div className="rounded-2xl bg-white/5 px-5 py-3 ring-1 ring-white/10">
            <dt className="text-xs font-bold uppercase tracking-[0.2em] text-white/50">Players</dt>
            <dd className="whitespace-nowrap text-xl font-black tabular-nums sm:text-2xl xl:text-3xl">{t.squad} / {s.settings.maxSquad}</dd>
          </div>
        </dl>
      </div>
      {squad.length === 0 ? (
        <p className="mt-6 rounded-2xl bg-white/5 px-4 py-12 text-center text-xl text-white/60">No players yet</p>
      ) : (
        <ol className="mt-6 grid gap-2 sm:grid-cols-2 lg:max-h-[var(--most)] lg:min-h-0 lg:flex-1 lg:[grid-auto-rows:minmax(0,1fr)] lg:[grid-template-columns:var(--cols)]">
          {squad.map((p) => (
            <li key={p.id} className="flex h-14 items-center gap-3 overflow-hidden rounded-xl bg-white/5 pr-3 ring-1 ring-white/10 [container-type:size] lg:h-auto">
              {/* eslint-disable-next-line @next/next/no-img-element -- private uploaded photo */}
              <img src={p.photoUrl} alt="" className="h-full w-[100cqh] shrink-0 object-cover object-top" />
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block truncate font-bold [font-size:clamp(0.8rem,30cqh,2.25rem)]">{p.name}</span>
                <span className="block truncate text-white/60 [font-size:clamp(0.65rem,20cqh,1.4rem)]">
                  <span className="font-black tabular-nums text-gold-light">{points(p.price ?? 0)}</span> · {p.retainedAs ? RETAINED_LABELS[p.retainedAs] : p.role}
                </span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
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
