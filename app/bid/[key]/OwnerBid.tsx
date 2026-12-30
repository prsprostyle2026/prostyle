"use client";

import { useState, useTransition } from "react";
import { ownerBid } from "@/app/auction/actions";
import BidClock from "@/app/auction/[id]/BidClock";
import RoleBalance from "@/app/auction/[id]/RoleBalance";
import TeamLogo from "@/app/auction/[id]/TeamLogo";
import TeamView from "@/app/auction/[id]/TeamView";
import { safely } from "@/app/auction/[id]/safely";
import { useAwake, useLive, useSecondsLeft } from "@/app/auction/[id]/useLive";
import type { AuctionState } from "@/lib/auction";
import { cantBid } from "@/lib/auction-rules";
import { points } from "@/lib/tournament-options";

// One big bid button for the owner's own team, with the player, the price and their purse.
export default function OwnerBid({ initial, bidKey, teamId }: { initial: AuctionState; bidKey: string; teamId: string }) {
  const { s, status, offset, reload } = useLive(initial, `/bid/${bidKey}/state`, 1200);
  useAwake();
  const secondsLeft = useSecondsLeft(s, offset);
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [viewing, setViewing] = useState(false);
  const me = s.teams.find((t) => t.id === teamId);
  const p = s.players.find((x) => x.id === s.currentId) ?? null;
  const leader = s.teams.find((t) => t.id === s.bid?.teamId) ?? null;
  const last = s.players.find((x) => x.id === s.lastResultId) ?? null;

  if (!me || status === "closed") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-neutral-950 px-6 text-center text-white">
        <p>This link isn&apos;t working any more, or bidding from phones is switched off. Ask the organiser.</p>
      </main>
    );
  }
  const why = cantBid(s, me, s.nextBid) || (s.settings.stopLate && secondsLeft === 0 ? "Time's up" : "");
  const leading = leader?.id === me.id;
  const bid = () =>
    start(async () => {
      const r = await safely(() => ownerBid(bidKey, p!.id, s.nextBid));
      setError(r?.error ?? "");
      reload();
    });

  return (
    <div className="flex min-h-dvh flex-col bg-neutral-950 text-white">
      {viewing && <TeamView s={s} teamId={me.id} onClose={() => setViewing(false)} />}
      <button type="button" onClick={() => setViewing(true)} title="See your squad" className="flex items-center gap-3 border-b border-white/10 px-4 py-3 text-left">
        <TeamLogo name={me.name} url={me.logoUrl} size={44} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-black">{me.name}</span>
          <span className="block text-xs text-white/60">{me.squad}/{s.settings.maxSquad} players · tap to see your squad</span>
          <RoleBalance s={s} teamId={me.id} className="text-xs text-white/60" />
        </span>
        <span className="text-right">
          <span className="block text-[10px] font-bold uppercase tracking-widest text-white/50">Purse left</span>
          <span className="block font-black tabular-nums text-gold-light">{points(me.purseLeft)}</span>
        </span>
      </button>
      {status === "offline" && <p role="alert" className="bg-red-600 px-4 py-2 text-center text-sm font-bold">No connection. Bid in the room until it&apos;s back.</p>}

      {p ? (
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 p-4">
          <div className="flex gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element -- private uploaded photo */}
            <img src={p.photoUrl} alt="" className="h-36 w-28 shrink-0 rounded-2xl object-cover ring-2 ring-gold/60" />
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-widest text-gold-light">{p.regNo !== null && `#${p.regNo} · `}{p.role}</p>
              <h1 className="mt-1 break-words text-2xl font-black uppercase italic leading-tight">{p.name}</h1>
              <p className="mt-1 text-sm text-white/70">{[p.batting, p.bowling].filter(Boolean).join(" · ")}</p>
              {p.city && <p className="text-sm text-white/70">{p.city}</p>}
            </div>
          </div>
          <div className={`rounded-2xl p-4 ring-1 ${leading ? "bg-green-600 ring-green-500" : "bg-white/5 ring-white/10"}`}>
            <p className="text-xs font-bold uppercase tracking-[0.2em] opacity-75">{s.bid ? "Highest bid" : "Base price"}</p>
            <p className="text-4xl font-black tabular-nums">{points(s.bid?.amount ?? p.basePrice)}</p>
            <p className="truncate font-semibold">{leading ? "You have the highest bid" : leader ? leader.name : "No bids yet"}</p>
          </div>
          <BidClock s={s} offset={offset} big />
          {error && <p role="alert" className="rounded-xl bg-red-600/20 px-4 py-3 text-sm font-semibold text-red-200">{error}</p>}
          <button
            type="button"
            disabled={pending || why !== "" || status === "offline"}
            onClick={bid}
            className="mt-auto w-full rounded-2xl bg-gold px-6 py-7 text-3xl font-black uppercase tabular-nums tracking-wide text-neutral-950 active:scale-[0.98] disabled:bg-white/15 disabled:text-white/60"
          >
            {pending ? "Sending…" : why || `Bid ${points(s.nextBid)}`}
          </button>
        </main>
      ) : (
        <main className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
          {s.screen === "break" ? (
            <p className="text-2xl font-black">{s.breakText || "Auction paused"}</p>
          ) : (
            <>
              {last && (
                <p className="text-lg">
                  <span className="font-bold">{last.name}</span>{" "}
                  {last.status === "sold" ? `sold to ${s.teams.find((t) => t.id === last.teamId)?.name} for ${points(last.price ?? 0)}` : "unsold"}
                </p>
              )}
              <p className="text-white/60">Waiting for the next player…</p>
            </>
          )}
        </main>
      )}
    </div>
  );
}
