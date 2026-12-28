"use client";

import type { AuctionState } from "@/lib/auction";
import { useSecondsLeft } from "./useLive";

// The countdown for the player on the block. It only warns: the auctioneer decides when a player is sold.
export default function BidClock({ s, offset, big }: { s: AuctionState; offset: number | null; big?: boolean }) {
  const left = useSecondsLeft(s, offset);
  if (left === null) return null;
  const share = left / s.settings.timer;
  const call = left === 0 ? "Time's up" : share <= 0.2 ? "Going twice…" : share <= 0.4 ? "Going once…" : "Time to bid";
  const tone = share <= 0.2 ? "text-red-400" : share <= 0.4 ? "text-gold-light" : "text-white";
  const bar = share <= 0.2 ? "bg-red-500" : "bg-gold";
  return (
    <div role="timer" aria-label="Bid clock" className={big ? "w-full" : "w-40"}>
      <div className={`flex items-baseline justify-between gap-4 ${tone}`}>
        <span className={`font-black uppercase tracking-wider ${big ? "text-xl sm:text-3xl" : "text-xs"}`}>{call}</span>
        <span className={`font-black tabular-nums ${big ? "text-4xl sm:text-6xl" : "text-2xl"}`}>{Math.ceil(left)}</span>
      </div>
      <div className={`mt-1 overflow-hidden rounded-full bg-white/15 ${big ? "h-3" : "h-1.5"}`}>
        <div className={`h-full rounded-full transition-[width] duration-200 ease-linear ${bar}`} style={{ width: `${share * 100}%` }} />
      </div>
    </div>
  );
}
