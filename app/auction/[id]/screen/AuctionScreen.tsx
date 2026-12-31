"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { AuctionPlayer, AuctionState, AuctionTeam } from "@/lib/auction";
import { LogoPlate } from "@/app/components/Logo";
import { points } from "@/lib/tournament-options";
import { RETAINED_LABELS } from "@/lib/auction-rules";
import BidClock from "../BidClock";
import TeamLogo from "../TeamLogo";
import TeamView from "../TeamView";
import { useAwake, useLive } from "../useLive";
import Celebration, { hammer } from "./Celebration";
import { BreakPanel, Sponsor, SquadsPanel, TeamPanel, TopPanel } from "./ScreenPanels";

// What the room sees on a projector or TV: the player on the block and the bid, or the last
// result, with every team's purse along the bottom. Updates itself. The public live page uses it too.
export default function AuctionScreen({ initial, stateUrl, pollMs = 1500 }: { initial: AuctionState; stateUrl: string; pollMs?: number }) {
  const { s, status, offset } = useLive(initial, stateUrl, pollMs);
  useAwake();
  // Team shown full screen, and who was on the block when it was opened.
  const [viewing, setViewing] = useState<{ teamId: string; playerId: string | null } | null>(null);

  // A new sale since the page opened: confetti, and the hammer if sound is on.
  const result = s.players.find((p) => p.id === s.lastResultId);
  const resultKey = result ? `${result.id}|${result.status}|${result.soldAt}` : "";
  const [seen, setSeen] = useState(resultKey);
  const [party, setParty] = useState(false);
  if (resultKey !== seen) {
    setSeen(resultKey);
    setParty(result?.status === "sold");
  }
  const audio = useRef<AudioContext | null>(null);
  const [sound, setSound] = useState(false);
  const knock = useEffectEvent(() => {
    if (party && sound && audio.current) hammer(audio.current);
  });
  useEffect(() => knock(), [resultKey]);
  // Browsers only allow sound after a click, so it starts from this button. It knocks once as a test.
  const toggleSound = () => {
    if (!sound) {
      audio.current ??= new AudioContext();
      audio.current.resume().catch(() => {});
      hammer(audio.current);
    }
    setSound(!sound);
  };

  const team = (id: string | null | undefined) => s.teams.find((t) => t.id === id) ?? null;
  const current = s.players.find((p) => p.id === s.currentId) ?? null;
  const leader = team(s.bid?.teamId);
  const last = s.players.find((p) => p.id === s.lastResultId) ?? null;
  const sold = s.players.filter((p) => p.status === "sold");
  const auctioned = sold.filter((p) => !p.retainedAs);
  const idle = !current;
  const left = s.players.filter((p) => p.status === "available").length;
  const recent = [...auctioned].sort((a, b) => (b.soldAt ?? "").localeCompare(a.soldAt ?? "")).slice(0, 5);

  // The team the auctioneer has put on the live screens. It replaces a team opened on this screen.
  const shown = team(s.showTeamId);
  const [seenShown, setSeenShown] = useState(s.showTeamId);
  if (s.showTeamId !== seenShown) {
    setSeenShown(s.showTeamId);
    if (s.showTeamId) setViewing(null);
  }

  // The room mustn't miss the bidding: the team view gives way when the next player comes up.
  const viewedTeam = viewing && (s.currentId === null || s.currentId === viewing.playerId) ? viewing.teamId : null;
  if (viewing && !viewedTeam) setViewing(null); // closed for good, not just while bidding

  return (
    <div className={`relative flex min-h-screen flex-col overflow-hidden bg-neutral-950 text-white ${shown ? "lg:h-screen" : ""}`}>
      {party && idle && !shown && <Celebration key={resultKey} />}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(212,161,42,0.22),transparent_55%)]" />

      {viewedTeam && <TeamView s={s} teamId={viewedTeam} onClose={() => setViewing(null)} />}

      <header className="relative flex flex-wrap items-center justify-between gap-x-1.5 gap-y-2 border-b sm:gap-x-4 border-white/10 px-3 py-3 sm:px-8 sm:py-4">
        <LogoPlate className="rounded-lg px-2 py-1.5 sm:px-3 sm:py-2" imageClass="h-5 w-auto sm:h-9" />
        {/* On phones the name gets a row of its own, under the logo and the counts. */}
        <div className="order-last flex min-w-0 basis-full items-center gap-3 sm:order-none sm:flex-1 sm:basis-0 sm:gap-4">
          <span className="flex items-center gap-2 shrink-0 rounded-full bg-red-600 px-3 py-1 text-xs font-black uppercase tracking-[0.2em]">
            <span className="h-2 w-2 animate-pulse rounded-full bg-white" /> Live auction
          </span>
          <p className="truncate pr-1.5 text-lg font-black uppercase italic tracking-tight text-gold-light sm:text-2xl">{s.tournamentName}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5 text-xs sm:text-sm text-white/70 sm:gap-6">
          <span><span className="text-base font-black text-white tabular-nums sm:text-lg">{sold.length}</span> sold</span>
          <span><span className="text-base font-black text-white tabular-nums sm:text-lg">{left}</span> to go</span>
          {status !== "ok" && (
            <span className="rounded bg-red-600 px-2 py-0.5 font-bold text-white">{status === "closed" ? "Live page ended" : "Reconnecting…"}</span>
          )}
          <button type="button" onClick={toggleSound} aria-pressed={sound} className="rounded-lg border border-white/20 px-2 py-1.5 sm:px-3 text-xs font-semibold hover:bg-white/10">
            {sound ? "Sound on" : "Sound off"}
          </button>
          <button
            type="button"
            onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {})}
            className="hidden rounded-lg border border-white/20 px-3 py-1.5 text-xs font-semibold hover:bg-white/10 sm:block"
          >
            Full screen
          </button>
        </div>
      </header>

      <main className="relative flex min-h-0 flex-1 items-center justify-center px-4 py-6 sm:px-8 sm:py-8">
        {shown ? (
          <TeamPanel key={shown.id} s={s} t={shown} />
        ) : current ? (
          <OnTheBlock p={current} s={s} leader={leader} offset={offset} />
        ) : s.screen === "break" ? (
          <BreakPanel s={s} />
        ) : s.screen === "top" ? (
          <TopPanel s={s} />
        ) : s.screen === "squads" ? (
          <SquadsPanel s={s} />
        ) : last ? (
          <Result p={last} team={team(last.teamId)} />
        ) : (
          <div className="text-center">
            <p className="text-sm font-bold uppercase tracking-[0.4em] text-gold-light">Player auction</p>
            <p className="mt-4 text-4xl font-black uppercase italic tracking-tight sm:text-6xl">Starting soon</p>
            <p className="mt-4 text-xl text-white/60">{s.players.length} players · {s.teams.length} teams · {points(s.settings.purse)} purse{s.teams.every((t) => t.ownPurse === null) && " each"}</p>
            <Sponsor url={s.sponsorUrl} />
          </div>
        )}
      </main>

      {idle && !shown && s.screen === "live" && recent.length > 0 && (
        <div className="relative mx-4 sm:mx-8 mb-4 flex items-center gap-4 overflow-hidden rounded-xl bg-white/5 px-4 py-2 text-sm ring-1 ring-white/10">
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

      {/* A team being shown needs the height, so the purses make room on big screens. */}
      <footer
        className={`relative grid grid-cols-2 gap-2 border-t border-white/10 bg-black/40 p-3 md:grid-cols-4 md:p-4 xl:[grid-template-columns:var(--cols)] ${shown ? "lg:hidden" : ""}`}
        style={{ "--cols": `repeat(${Math.min(Math.max(s.teams.length, 1), 8)}, minmax(0, 1fr))` } as React.CSSProperties}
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
                  <span className={`block h-full ${lead ? "bg-neutral-950" : "bg-gold"}`} style={{ width: `${Math.max(0, (t.purseLeft / t.purse) * 100)}%` }} />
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

function OnTheBlock({ p, s, leader, offset }: { p: AuctionPlayer; s: AuctionState; leader: AuctionTeam | null; offset: number | null }) {
  const category = s.categories.find((c) => c.id === p.categoryId);
  return (
    <div className="grid w-full max-w-7xl items-center gap-6 md:gap-12 md:grid-cols-[auto_1fr]">
      <div className="relative mx-auto w-32 md:w-[min(28rem,30vw,42vh)]">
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
          {category && <span className="inline-block rounded-full bg-white/15 px-4 py-1.5 text-sm font-black uppercase tracking-[0.2em]">{category.name}</span>}
        </div>
        <h1 className="mt-4 break-words text-4xl font-black sm:mt-5 sm:text-6xl uppercase italic leading-[0.95] tracking-tight lg:text-[min(6rem,11vh)]">{p.name}</h1>
        <dl className="mt-4 grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
          {p.batting && <Stat label="Batting">{p.batting}</Stat>}
          {p.bowling && <Stat label="Bowling">{p.bowling}</Stat>}
          {p.city && <Stat label="City">{p.city}</Stat>}
          {p.previousTeam && <Stat label="Played for">{p.previousTeam}</Stat>}
        </dl>
        {p.achievements && <p className="mt-3 line-clamp-2 max-w-2xl text-lg text-white/70">{p.achievements}</p>}
        <div className="mt-4 flex flex-wrap items-center gap-4 rounded-3xl bg-white/[0.06] p-4 sm:gap-6 ring-1 ring-white/15">
          {leader ? <TeamLogo name={leader.name} url={leader.logoUrl} size={96} /> : (
            <span className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full border-2 border-dashed border-white/25 text-xs font-bold uppercase tracking-widest text-white/40">
              Bid?
            </span>
          )}
          <div className="min-w-0">
            <p className="text-sm font-bold uppercase tracking-[0.3em] text-gold-light">{s.bid ? "Current bid" : "Base price"}</p>
            <p key={s.bid?.amount ?? 0} className="animate-[pulse_0.7s_ease-out_1] text-4xl font-black tabular-nums leading-tight sm:text-6xl lg:text-[min(5rem,10vh)]">
              {points(s.bid?.amount ?? p.basePrice)}
            </p>
            <p className="truncate text-xl font-bold sm:text-3xl">{leader ? leader.name : "Waiting for the first bid"}</p>
          </div>
          <div className="min-w-48 flex-1 lg:max-w-sm lg:ml-auto"><BidClock s={s} offset={offset} big /></div>
        </div>
        {s.bids.length > 1 && (
          <ol aria-label="Bid history" className="mt-3 flex flex-wrap gap-2">
            {s.bids.map((b, i) => (
              <li key={b.amount} className={`flex items-center gap-2 rounded-full px-3 py-1 text-sm ${i === 0 ? "bg-gold text-neutral-950" : "bg-white/10"}`}>
                <span className="max-w-40 truncate font-semibold">{s.teams.find((t) => t.id === b.teamId)?.name}</span>
                <span className="font-black tabular-nums">{points(b.amount)}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}

function Result({ p, team }: { p: AuctionPlayer; team: AuctionTeam | null }) {
  const sold = p.status === "sold";
  return (
    <div className="flex flex-col items-center text-center">
      <div className="flex items-center gap-4 sm:gap-10">
        {/* eslint-disable-next-line @next/next/no-img-element -- private uploaded photo */}
        <img src={p.photoUrl} alt="" className={`h-32 w-32 rounded-full object-cover ring-8 sm:h-64 sm:w-64 ${sold ? "ring-green-500" : "ring-white/20 grayscale"}`} />
        {sold && team && (
          <>
            <span className="text-3xl font-black text-gold-light sm:text-6xl">→</span>
            <span className="sm:hidden"><TeamLogo name={team.name} url={team.logoUrl} size={128} className="ring-8 ring-gold" /></span>
            <span className="hidden sm:block"><TeamLogo name={team.name} url={team.logoUrl} size={256} className="ring-8 ring-gold" /></span>
          </>
        )}
      </div>
      <p className="mt-8 break-words text-3xl font-black uppercase italic tracking-tight sm:text-6xl">
        {p.regNo !== null && <span className="mr-4 text-white/50 not-italic tabular-nums">#{p.regNo}</span>}
        {p.name}
      </p>
      {p.retainedAs && <p className="mt-2 text-xl font-bold text-gold-light">{RETAINED_LABELS[p.retainedAs]}</p>}
      {sold ? (
        <>
          <p className="mt-6 -rotate-2 rounded-2xl bg-green-600 px-8 py-3 text-4xl sm:px-12 sm:text-7xl font-black uppercase tracking-[0.2em] shadow-2xl shadow-green-600/40">Sold</p>
          <p className="mt-6 text-2xl font-bold sm:text-4xl">
            to {team?.name} for <span className="text-gold-light tabular-nums">{points(p.price ?? 0)}</span>
          </p>
        </>
      ) : (
        <p className="mt-6 rounded-2xl bg-white/10 px-8 py-3 text-4xl sm:px-12 sm:text-6xl font-black uppercase tracking-[0.2em] text-white/80">Unsold</p>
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
