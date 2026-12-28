// Auction rules shared by the browser and the server.
import type { AuctionPlayer, AuctionSettings, AuctionState, AuctionTeam } from "./auction";
import { PLAYER_ROLES, points } from "./tournament-options";

export type BidStep = { from: number; step: number }; // from this price on, bids go up by `step`
export const MAX_STEPS = 4;
export const MAX_CATEGORIES = 12;
export const BREAK_TEXT_MAX = 120;

// Players put straight into a team without bidding.
export const RETAINED_AS = ["captain", "icon", "owner", "retained"] as const;
export type RetainedAs = (typeof RETAINED_AS)[number];
export const RETAINED_LABELS: Record<RetainedAs, string> = { captain: "Captain", icon: "Icon player", owner: "Owner", retained: "Retained" };

// What the big screen shows while nobody is on the block.
export const SCREENS = ["live", "break", "top", "squads"] as const;
export type Screen = (typeof SCREENS)[number];
export const SCREEN_LABELS: Record<Screen, string> = { live: "Live auction", break: "Break", top: "Top buys", squads: "All squads" };

export const ROLE_SHORT: Record<string, string> = { Batsman: "Bat", Bowler: "Bowl", "All-rounder": "AR", "Wicket-keeper batsman": "WK" };

// How much the next bid goes up by when the price is `price`.
export function stepAt(s: Pick<AuctionSettings, "increment" | "steps">, price: number) {
  let step = s.increment;
  for (const x of s.steps) if (price >= x.from) step = x.step;
  return step;
}

// Why a team can't bid this amount, or "" when it can.
export function cantBid(s: AuctionState, t: AuctionTeam, amount: number) {
  if (s.bid?.teamId === t.id) return "Highest bidder";
  if (t.full) return "Squad full";
  return t.maxBid < amount ? `Max ${points(t.maxBid)}` : "";
}

export const squadOf = (s: AuctionState, teamId: string): AuctionPlayer[] =>
  s.players.filter((p) => p.status === "sold" && p.teamId === teamId).sort((a, b) => (a.soldAt ?? "").localeCompare(b.soldAt ?? ""));

// How many of each player type a team has, and how many the rules ask for.
export function balance(s: AuctionState, teamId: string) {
  const squad = squadOf(s, teamId);
  return PLAYER_ROLES.map((role) => ({ role, have: squad.filter((p) => p.role === role).length, min: s.settings.roleMin[role] ?? 0 }));
}

// Bought by bidding (not retained), dearest first.
export const topBuys = (s: AuctionState) =>
  s.players.filter((p) => p.status === "sold" && !p.retainedAs).sort((a, b) => (b.price ?? 0) - (a.price ?? 0));
