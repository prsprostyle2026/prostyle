import "server-only";
import { notFound } from "next/navigation";
import { requireAnyUser, type SessionUser } from "./auth";
import { query, type PoolClient } from "./db";
import { isUuid } from "./documents";
import { canSeeTournament } from "./tournament-users";
import { uploadUrl } from "./uploads";

// Player auctions for open tournaments. Staff, and organiser logins given the tournament, run them.

// The signed-in user if they may run this tournament's auction; otherwise "not found".
export async function requireAuctionAccess(tournamentId: string): Promise<SessionUser> {
  const user = await requireAnyUser();
  if (!isUuid(tournamentId)) notFound();
  if (user.role !== "staff" && !(await canSeeTournament(user.id, tournamentId))) notFound();
  return user;
}

// Same check for server actions and route handlers: null when not allowed.
export async function auctionUser(tournamentId: string): Promise<SessionUser | null> {
  const user = await requireAnyUser();
  if (!isUuid(tournamentId)) return null;
  if (user.role !== "staff" && !(await canSeeTournament(user.id, tournamentId))) return null;
  return user;
}

export type AuctionSettings = { purse: number; basePrice: number; increment: number; minSquad: number; maxSquad: number };

export type AuctionTeam = {
  id: string;
  name: string;
  ownerName: string;
  ownerPhone: string;
  logoUrl: string | null;
  spent: number;
  squad: number; // players bought
  purseLeft: number;
  maxBid: number; // most it can bid and still afford the base price for the rest of its minimum squad
  full: boolean; // squad at the maximum
};

export type AuctionPlayer = {
  id: string;
  regNo: number | null; // registration number, used to find players at the auction
  name: string;
  photoUrl: string;
  role: string;
  batting: string;
  bowling: string;
  city: string;
  previousTeam: string;
  achievements: string;
  status: "available" | "sold" | "unsold";
  teamId: string | null;
  price: number | null;
  soldAt: string | null; // for ordering
};

export type AuctionBid = { teamId: string; amount: number };

export type AuctionState = {
  tournamentId: string;
  tournamentName: string;
  kind: string;
  settings: AuctionSettings;
  teams: AuctionTeam[];
  players: AuctionPlayer[]; // confirmed registrations, plus anyone already sold or on the block
  currentId: string | null;
  bid: AuctionBid | null; // highest bid for the player on the block
  nextBid: number; // what the next bid would be
  lastResultId: string | null;
  version: string; // changes whenever anything changes, for the big screen
};

// Most a team can bid now: keep the base price for each slot it still has to fill after this player.
export function maxBidFor(s: AuctionSettings, spent: number, squad: number) {
  const left = s.purse - spent;
  const slotsAfter = Math.max(0, s.minSquad - (squad + 1));
  return Math.max(0, left - slotsAfter * s.basePrice);
}

type Db = Pick<PoolClient, "query">;

export async function getAuctionState(tournamentId: string, db: Db = { query } as Db): Promise<AuctionState | null> {
  if (!isUuid(tournamentId)) return null;
  const t = (
    await db.query<{
      name: string; kind: string; purse: number; base: number; inc: number; min: number; max: number;
      player: string | null; last: string | null; updated: string | null;
    }>(
      `SELECT name, kind, auction_purse AS purse, auction_base_price AS base, auction_increment AS inc,
              auction_min_squad AS min, auction_max_squad AS max, auction_player_id AS player,
              auction_last_result_id AS last, auction_updated_at::text AS updated
       FROM tournaments WHERE id = $1`,
      [tournamentId],
    )
  ).rows[0];
  if (!t) return null;
  const settings: AuctionSettings = { purse: t.purse, basePrice: t.base, increment: t.inc, minSquad: t.min, maxSquad: t.max };

  const teamRows = (
    await db.query<{ id: string; name: string; ownerName: string; ownerPhone: string; logoId: string | null; spent: number; squad: number }>(
      `SELECT a.id, a.name, a.owner_name AS "ownerName", a.owner_phone AS "ownerPhone", a.logo_id AS "logoId",
              coalesce(sum(r.sold_price), 0)::int AS spent, count(r.id)::int AS squad
       FROM auction_teams a
       LEFT JOIN tournament_registrations r ON r.auction_team_id = a.id AND r.auction_status = 'sold'
       WHERE a.tournament_id = $1
       GROUP BY a.id ORDER BY a.created_at`,
      [tournamentId],
    )
  ).rows;
  const teams: AuctionTeam[] = teamRows.map(({ logoId, ...tm }) => ({
    ...tm,
    logoUrl: uploadUrl(logoId),
    purseLeft: settings.purse - tm.spent,
    maxBid: maxBidFor(settings, tm.spent, tm.squad),
    full: tm.squad >= settings.maxSquad,
  }));

  const playerRows = (
    await db.query<Omit<AuctionPlayer, "photoUrl"> & { photoId: string }>(
      `SELECT r.id, r.reg_no AS "regNo", r.player_name AS name, r.photo_id AS "photoId", r.player_role AS role, r.batting_style AS batting,
              r.bowling_style AS bowling, r.city, r.previous_team AS "previousTeam", r.achievements,
              r.auction_status AS status, r.auction_team_id AS "teamId", r.sold_price AS price, r.sold_at::text AS "soldAt"
       FROM tournament_registrations r
       WHERE r.tournament_id = $1 AND r.team_id IS NULL
         AND (r.status = 'confirmed' OR r.auction_status = 'sold' OR r.id = $2)
       ORDER BY r.reg_no, r.created_at`,
      [tournamentId, t.player],
    )
  ).rows;
  const players = playerRows.map(({ photoId, ...p }) => ({ ...p, photoUrl: `/files/${photoId}` }));

  let bid: AuctionBid | null = null;
  if (t.player) {
    const b = (
      await db.query<{ teamId: string; amount: number }>(
        `SELECT team_id AS "teamId", amount FROM auction_bids WHERE registration_id = $1 ORDER BY id DESC LIMIT 1`,
        [t.player],
      )
    ).rows[0];
    bid = b ?? null;
  }
  return {
    tournamentId,
    tournamentName: t.name,
    kind: t.kind,
    settings,
    teams,
    players,
    currentId: t.player,
    bid,
    nextBid: bid ? bid.amount + settings.increment : settings.basePrice,
    lastResultId: t.last,
    version: `${t.updated ?? ""}|${bid?.amount ?? ""}|${t.player ?? ""}`,
  };
}
