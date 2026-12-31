"use client";

import { useEffect, useState, type ReactNode } from "react";
import TeamLogo from "@/app/auction/[id]/TeamLogo";
import { LogoPlate } from "@/app/components/Logo";
import { useLive, useSecondsLeft } from "@/app/auction/[id]/useLive";
import type { AuctionPlayer, AuctionState, AuctionTeam } from "@/lib/auction";
import { squadOf, topBuys } from "@/lib/auction-rules";
import { points } from "@/lib/tournament-options";

// Graphics for a live stream, over the camera picture: a badge at the top, the player and bid in a bar at the
// bottom, and the teams' purses under it. The middle stays clear. Sizes are in rem, which page.tsx ties to the
// size of the video, so no breakpoints or px here.
const TEAMS_SHOWN = 6;
const panel = "bg-neutral-950/90 text-white shadow-2xl ring-1 ring-white/15";

export default function Overlay({ initial, stateUrl }: { initial: AuctionState; stateUrl: string }) {
  const { s, status, offset } = useLive(initial, stateUrl, 1500);
  const turn = useTurn(7);
  // Viewers never see connection messages: the last figures stay up until it's back. Switched off means off.
  if (status === "closed") return null;

  const current = s.players.find((p) => p.id === s.currentId);
  const last = s.players.find((p) => p.id === s.lastResultId);
  const teamOf = (id: string | null | undefined) => s.teams.find((t) => t.id === id);
  const shown = teamOf(s.showTeamId); // the auctioneer clicked this team
  const sold = s.players.filter((p) => p.status === "sold").length;
  const left = s.players.filter((p) => p.status === "available").length;

  return (
    <div className="pointer-events-none fixed inset-0 text-white">
      <div className="absolute inset-x-12 top-10 flex items-start justify-between gap-8">
        <div className={`flex min-w-0 items-center gap-4 overflow-hidden rounded-2xl pr-5 ${panel}`}>
          <LogoPlate className="self-stretch px-5 py-3" imageClass="h-11 w-auto" />
          <span className="shrink-0 rounded-lg bg-red-600 px-3 py-1 text-xl font-black uppercase tracking-wider">Auction</span>
          <span className="max-w-[48rem] truncate pr-1 text-2xl font-black uppercase italic text-gold-light">{s.tournamentName}</span>
        </div>
        <div className={`shrink-0 rounded-2xl px-5 py-3 text-2xl font-bold tabular-nums ${panel}`}>
          {sold} <span className="text-white/60">sold</span> · {left} <span className="text-white/60">to go</span>
        </div>
      </div>

      <div className="absolute inset-x-0 bottom-10 mx-auto w-[114rem] max-w-[calc(100vw-2rem)] space-y-3">
        {shown ? (
          <Squad key={shown.id} s={s} team={shown} />
        ) : current ? (
          <Bidding key={current.id} s={s} p={current} leader={teamOf(s.bid?.teamId)} offset={offset} />
        ) : s.screen === "break" ? (
          <Message title={s.breakText || "Back soon"} label="Auction paused" sponsor={s.sponsorUrl} />
        ) : s.screen === "top" ? (
          <TopBuys s={s} />
        ) : s.screen === "squads" && s.teams.length > 0 ? (
          <Squad key={turn % s.teams.length} s={s} team={s.teams[turn % s.teams.length]} />
        ) : last ? (
          <Result key={`${last.id}|${last.soldAt}`} p={last} team={teamOf(last.teamId)} />
        ) : (
          <Message title="Starting soon" label="Player auction" sponsor={s.sponsorUrl} />
        )}
        <Purses s={s} leaderId={shown?.id ?? (current ? s.bid?.teamId : undefined)} turn={turn} />
      </div>
    </div>
  );
}

// Counts up every few seconds, to take turns showing things that don't all fit.
function useTurn(seconds: number) {
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTurn((n) => n + 1), seconds * 1000);
    return () => clearInterval(id);
  }, [seconds]);
  return turn;
}

// Longer text gets a smaller size, so names and prices fit without being cut off.
const nameSize = (name: string) => (name.length <= 16 ? "text-[4rem]" : name.length <= 24 ? "text-[3rem]" : name.length <= 40 ? "text-[2.25rem]" : "text-[1.75rem]");
const priceSize = (text: string) => (text.length <= 9 ? "text-[4.25rem]" : text.length <= 12 ? "text-[3.25rem]" : "text-[2.5rem]");

function Bar({ children, tone = "border-gold" }: { children: ReactNode; tone?: string }) {
  return <div className={`overlay-in flex h-60 items-stretch overflow-hidden rounded-3xl border-b-8 ${tone} ${panel}`}>{children}</div>;
}

function Photo({ p, grey }: { p: AuctionPlayer; grey?: boolean }) {
  // eslint-disable-next-line @next/next/no-img-element -- private uploaded photo, shared while the live page is on
  return <img src={p.photoUrl} alt="" className={`h-full w-48 shrink-0 object-cover object-top ${grey ? "grayscale" : ""}`} />;
}

function Who({ s, p }: { s?: AuctionState; p: AuctionPlayer }) {
  const category = s?.categories.find((c) => c.id === p.categoryId)?.name;
  return (
    <div className="flex min-w-0 flex-1 flex-col justify-center gap-2 px-8">
      <p className="flex items-center gap-3 whitespace-nowrap text-xl font-black uppercase tracking-wider">
        {p.regNo !== null && <span className="rounded-lg bg-white px-3 py-0.5 tabular-nums text-neutral-950">#{p.regNo}</span>}
        <span className="rounded-lg bg-gold px-3 py-0.5 text-neutral-950">{p.role}</span>
        {category && <span className="min-w-0 truncate rounded-lg bg-white/15 px-3 py-0.5">{category}</span>}
      </p>
      <p className={`line-clamp-2 break-words pr-2 font-black uppercase italic leading-[1.05] tracking-tight ${nameSize(p.name)}`}>{p.name}</p>
      <p className="truncate text-2xl text-white/75">{[p.batting, p.bowling, p.city].filter(Boolean).join(" · ")}</p>
    </div>
  );
}

function Bidding({ s, p, leader, offset }: { s: AuctionState; p: AuctionPlayer; leader?: AuctionTeam; offset: number | null }) {
  const price = points(s.bid?.amount ?? p.basePrice);
  return (
    <Bar>
      <Photo p={p} />
      <Who s={s} p={p} />
      <div className="flex w-[44rem] shrink-0 items-center gap-6 bg-white/[0.07] px-8">
        {leader && <TeamLogo name={leader.name} url={leader.logoUrl} size={128} rem />}
        <div className="min-w-0 flex-1">
          <p className="text-xl font-bold uppercase tracking-[0.2em] text-gold-light">{s.bid ? "Current bid" : "Base price"}</p>
          <p key={price} className={`overlay-pop whitespace-nowrap font-black tabular-nums leading-tight ${priceSize(price)}`}>{price}</p>
          <p className="truncate text-3xl font-bold">{leader?.name ?? "Waiting for the first bid"}</p>
        </div>
        <Clock s={s} offset={offset} />
      </div>
    </Bar>
  );
}

function Clock({ s, offset }: { s: AuctionState; offset: number | null }) {
  const left = useSecondsLeft(s, offset);
  if (left === null) return null;
  const share = left / s.settings.timer;
  const colour = share <= 0.2 ? "#ef4444" : "#f5c842";
  return (
    <div
      role="timer"
      aria-label="Bid clock"
      className="flex h-28 w-28 shrink-0 items-center justify-center rounded-full"
      style={{ background: `conic-gradient(${colour} ${share * 360}deg, rgba(255,255,255,0.15) 0deg)` }}
    >
      <span className="flex h-24 w-24 items-center justify-center rounded-full bg-neutral-950 text-5xl font-black tabular-nums" style={share <= 0.2 ? { color: "#f87171" } : undefined}>
        {Math.ceil(left)}
      </span>
    </div>
  );
}

function Result({ p, team }: { p: AuctionPlayer; team?: AuctionTeam }) {
  const sold = p.status === "sold" && team;
  const price = points(p.price ?? 0);
  return (
    <Bar tone={sold ? "border-green-500" : "border-white/40"}>
      <Photo p={p} grey={!sold} />
      <Who p={p} />
      <div className={`flex w-[52rem] shrink-0 items-center gap-6 px-8 ${sold ? "bg-green-700" : "bg-white/10"}`}>
        {sold ? (
          <>
            <TeamLogo name={team.name} url={team.logoUrl} size={144} rem />
            <div className="min-w-0 flex-1">
              <p className="text-3xl font-black uppercase tracking-[0.3em]">Sold</p>
              <p className={`whitespace-nowrap font-black tabular-nums leading-tight ${priceSize(price)}`}>{price}</p>
              <p className="truncate text-3xl font-bold">{team.name}</p>
            </div>
          </>
        ) : (
          <p className="w-full text-center text-[4.25rem] font-black uppercase tracking-[0.2em] text-white/80">Unsold</p>
        )}
      </div>
    </Bar>
  );
}

function Message({ label, title, sponsor }: { label: string; title: string; sponsor: string | null }) {
  return (
    <Bar>
      <div className="flex min-w-0 flex-1 flex-col justify-center px-12">
        <p className="text-2xl font-bold uppercase tracking-[0.3em] text-gold-light">{label}</p>
        <p className={`mt-2 line-clamp-3 break-words pr-2 font-black uppercase italic leading-[1.05] tracking-tight ${nameSize(title)}`}>{title}</p>
      </div>
      {sponsor && (
        <div className="flex w-96 shrink-0 flex-col items-center justify-center gap-2 bg-white p-5 text-neutral-950">
          <p className="text-lg font-bold uppercase tracking-[0.2em] text-neutral-500">Sponsored by</p>
          {/* eslint-disable-next-line @next/next/no-img-element -- uploaded sponsor logo */}
          <img src={sponsor} alt="Sponsor" className="min-h-0 w-full flex-1 object-contain" />
        </div>
      )}
    </Bar>
  );
}

function TopBuys({ s }: { s: AuctionState }) {
  const top = topBuys(s).slice(0, 5);
  if (!top.length) return <Message label="Top buys" title="No players sold yet" sponsor={null} />;
  return (
    <Bar>
      <p className="flex w-48 shrink-0 items-center justify-center bg-gold px-4 text-center text-4xl font-black uppercase italic leading-tight text-neutral-950">Top buys</p>
      <ol className="grid min-w-0 flex-1 grid-cols-5">
        {top.map((p) => (
          <li key={p.id} className="flex min-w-0 flex-col items-center justify-center border-l border-white/10 px-3 text-center">
            {/* eslint-disable-next-line @next/next/no-img-element -- private uploaded photo, shared while the live page is on */}
            <img src={p.photoUrl} alt="" className="h-24 w-24 rounded-full object-cover object-top ring-4 ring-gold" />
            <span className="mt-2 w-full truncate text-xl font-black">{p.name}</span>
            <span className="text-2xl font-black tabular-nums text-gold-light">{points(p.price ?? 0)}</span>
            <span className="w-full truncate text-base text-white/70">{s.teams.find((t) => t.id === p.teamId)?.name}</span>
          </li>
        ))}
      </ol>
    </Bar>
  );
}

// One team at a time. A full squad of 40 still fits: five columns, up to eight rows.
function Squad({ s, team }: { s: AuctionState; team: AuctionTeam }) {
  const squad = squadOf(s, team.id);
  const prices = squad.length <= 20; // four rows have room for a second line
  return (
    <div className={`overlay-in flex min-h-60 items-stretch overflow-hidden rounded-3xl border-b-8 border-gold ${panel}`}>
      <div className="flex w-80 shrink-0 flex-col items-center justify-center gap-2 bg-white/[0.07] px-4 text-center">
        <TeamLogo name={team.name} url={team.logoUrl} size={104} rem />
        <p className="line-clamp-2 w-full break-words text-2xl font-black leading-tight">{team.name}</p>
        <p className="text-lg leading-tight text-white/70">
          <span className="block whitespace-nowrap text-2xl font-black tabular-nums text-gold-light">{points(team.purseLeft)} left</span>
          {team.squad}/{s.settings.maxSquad} players
        </p>
      </div>
      <ol className="grid min-w-0 flex-1 grid-cols-5 content-center gap-x-6 gap-y-1.5 px-8 py-5 text-xl font-semibold">
        {squad.map((p) => (
          <li key={p.id} className="min-w-0 leading-tight">
            <span className="block truncate">{p.name}</span>
            {prices && <span className="block truncate text-lg font-black tabular-nums text-gold-light">{points(p.price ?? 0)}</span>}
          </li>
        ))}
        {squad.length === 0 && <li className="col-span-5 text-center text-white/60">No players yet</li>}
      </ol>
    </div>
  );
}

// At most six teams at a time, in even turns when there are more. The turn with the highest bidder, or the team being shown, stays up.
function Purses({ s, leaderId, turn }: { s: AuctionState; leaderId?: string; turn: number }) {
  if (!s.teams.length) return null;
  const pages = Math.ceil(s.teams.length / TEAMS_SHOWN);
  const each = Math.ceil(s.teams.length / pages);
  const at = s.teams.findIndex((t) => t.id === leaderId);
  const page = at >= 0 ? Math.floor(at / each) : turn % pages;
  const shown = s.teams.slice(page * each, (page + 1) * each);
  return (
    <ul className="grid gap-2" style={{ gridTemplateColumns: `repeat(${shown.length}, minmax(0, 1fr))` }}>
      {shown.map((t) => (
        <li key={t.id} className={`flex h-[4.5rem] min-w-0 items-center gap-3 rounded-2xl px-3 ${t.id === leaderId ? "bg-gold text-neutral-950" : panel}`}>
          <TeamLogo name={t.name} url={t.logoUrl} size={48} rem />
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block truncate text-lg font-bold">{t.name}</span>
            <span className="block truncate text-xl font-black tabular-nums">
              {points(t.purseLeft)} <span className="text-base font-semibold opacity-70">· {t.squad}/{s.settings.maxSquad}</span>
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}
