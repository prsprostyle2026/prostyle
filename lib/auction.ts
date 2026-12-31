import "server-only";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { requireAnyUser, type SessionUser } from "./auth";
import { type BidStep, type RetainedAs, type Screen, stepAt } from "./auction-rules";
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

export type AuctionSettings = {
  purse: number;
  basePrice: number;
  increment: number;
  minSquad: number;
  maxSquad: number;
  timer: number; // seconds per bid, 0 = no clock
  steps: BidStep[]; // bigger bid steps at higher prices
  roleMin: Record<string, number>; // fewest of each player type, a reminder only
  unsoldBase: number | null; // what unsold players start at when they come back, null = as usual
  reserve: boolean; // teams must keep the base price for the rest of their fewest players
  stopLate: boolean; // owners' phones can't bid once the clock reaches 0
  confirm: boolean; // ask before sold and unsold
};

export type AuctionCategory = { id: string; name: string; basePrice: number | null; maxPerTeam: number | null };

export type AuctionTeam = {
  id: string;
  name: string;
  ownerName: string;
  ownerPhone: string;
  logoUrl: string | null;
  ownPurse: number | null; // set when it isn't the same as everyone's
  purse: number;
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
  categoryId: string | null;
  ownBase: number | null; // base price set for this player alone
  basePrice: number; // what bidding starts at: their own, else their category's, else the auction's
  retainedAs: RetainedAs | null; // went into a team without bidding
  unregistered: boolean; // added by name and photo on the auction page: no Aadhaar card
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
  bids: AuctionBid[]; // latest bids for that player, newest first
  categories: AuctionCategory[];
  screen: Screen;
  showTeamId: string | null; // team the auctioneer is showing on the live screens, over anything else
  breakText: string;
  sponsorUrl: string | null;
  publicLive: boolean;
  playerList: boolean; // the public list of players is on
  ownerBids: boolean;
  now: number; // server time this was read (ms), to tell newer from older and to run the clock
  timerFrom: number | null; // when the bid clock last restarted (ms), null when stopped
  nextBid: number; // what the next bid would be
  lastResultId: string | null;
  version: string; // changes whenever anything changes, for the big screen
};

// Most a team can bid now: keep the base price for each slot it still has to fill after this player.
export function maxBidFor(s: AuctionSettings, team: { purse: number; spent: number; squad: number }) {
  const left = team.purse - team.spent;
  const slotsAfter = s.reserve ? Math.max(0, s.minSquad - (team.squad + 1)) : 0;
  return Math.max(0, left - slotsAfter * s.basePrice);
}

type Db = Pick<PoolClient, "query">;

export async function getAuctionState(tournamentId: string, db: Db = { query } as Db): Promise<AuctionState | null> {
  if (!isUuid(tournamentId)) return null;
  const t = (
    await db.query<{
      name: string; kind: string; purse: number; base: number; inc: number; min: number; max: number;
      player: string | null; last: string | null; updated: string | null; now: number; timer: number; timerFrom: number | null;
      steps: BidStep[]; roleMin: Record<string, number>; screen: Screen; showTeam: string | null; breakText: string; sponsor: string | null; live: boolean; playerList: boolean; ownerBids: boolean;
      unsoldBase: number | null; reserve: boolean; stopLate: boolean; confirm: boolean;
    }>(
      `SELECT name, kind, auction_purse AS purse, auction_base_price AS base, auction_increment AS inc,
              auction_min_squad AS min, auction_max_squad AS max, auction_player_id AS player,
              auction_last_result_id AS last, auction_updated_at::text AS updated,
              (extract(epoch FROM clock_timestamp()) * 1000)::float8 AS now, auction_timer AS timer,
              (extract(epoch FROM auction_timer_from) * 1000)::float8 AS "timerFrom",
              auction_steps AS steps, auction_role_min AS "roleMin", auction_screen AS screen, auction_show_team_id AS "showTeam", auction_break_text AS "breakText",
              auction_sponsor_id AS sponsor, auction_public AS live, auction_player_list AS "playerList", auction_owner_bids AS "ownerBids",
              auction_unsold_base AS "unsoldBase", auction_reserve AS reserve, auction_stop_late AS "stopLate", auction_confirm AS confirm
       FROM tournaments WHERE id = $1`,
      [tournamentId],
    )
  ).rows[0];
  if (!t) return null;
  const settings: AuctionSettings = { purse: t.purse, basePrice: t.base, increment: t.inc, minSquad: t.min, maxSquad: t.max, timer: t.timer, steps: t.steps, roleMin: t.roleMin,
    unsoldBase: t.unsoldBase, reserve: t.reserve, stopLate: t.stopLate, confirm: t.confirm };
  const categories = (
    await db.query<AuctionCategory>(
      `SELECT id, name, base_price AS "basePrice", max_per_team AS "maxPerTeam" FROM auction_categories WHERE tournament_id = $1 ORDER BY base_price DESC NULLS LAST, name`,
      [tournamentId],
    )
  ).rows;

  const teamRows = (
    await db.query<{ id: string; name: string; ownerName: string; ownerPhone: string; logoId: string | null; ownPurse: number | null; spent: number; squad: number }>(
      `SELECT a.id, a.name, a.owner_name AS "ownerName", a.owner_phone AS "ownerPhone", a.logo_id AS "logoId", a.purse AS "ownPurse",
              coalesce(sum(r.sold_price), 0)::int AS spent, count(r.id)::int AS squad
       FROM auction_teams a
       LEFT JOIN tournament_registrations r ON r.auction_team_id = a.id AND r.auction_status = 'sold'
       WHERE a.tournament_id = $1
       GROUP BY a.id ORDER BY a.created_at`,
      [tournamentId],
    )
  ).rows;
  const teams: AuctionTeam[] = teamRows.map(({ logoId, ...tm }) => {
    const purse = tm.ownPurse ?? settings.purse;
    return {
      ...tm,
      purse,
      logoUrl: uploadUrl(logoId),
      purseLeft: purse - tm.spent,
      maxBid: maxBidFor(settings, { ...tm, purse }),
      full: tm.squad >= settings.maxSquad,
    };
  });

  const playerRows = (
    await db.query<Omit<AuctionPlayer, "photoUrl" | "basePrice"> & { photoId: string }>(
      `SELECT r.id, r.reg_no AS "regNo", r.player_name AS name, r.photo_id AS "photoId", r.player_role AS role, r.batting_style AS batting,
              r.bowling_style AS bowling, r.city, r.previous_team AS "previousTeam", r.achievements,
              r.auction_status AS status, r.auction_team_id AS "teamId", r.sold_price AS price, r.sold_at::text AS "soldAt",
              r.auction_category_id AS "categoryId", r.auction_base_price AS "ownBase", r.auction_retained_as AS "retainedAs",
              r.aadhaar_id IS NULL AS unregistered
       FROM tournament_registrations r
       WHERE r.tournament_id = $1 AND r.team_id IS NULL
         AND (r.status = 'confirmed' OR r.auction_status = 'sold' OR r.id = $2)
       ORDER BY r.reg_no, r.created_at`,
      [tournamentId, t.player],
    )
  ).rows;
  const players = playerRows.map(({ photoId, ...p }) => {
    const usual = p.ownBase ?? categories.find((c) => c.id === p.categoryId)?.basePrice ?? settings.basePrice;
    return {
      ...p,
      photoUrl: `/files/${photoId}`,
      // Coming back after going unsold can only make a player cheaper.
      basePrice: p.status === "unsold" && settings.unsoldBase !== null ? Math.min(usual, settings.unsoldBase) : usual,
    };
  });

  let bids: AuctionBid[] = [];
  if (t.player) {
    bids = (
      await db.query<{ teamId: string; amount: number }>(
        `SELECT team_id AS "teamId", amount FROM auction_bids WHERE registration_id = $1 ORDER BY id DESC LIMIT 5`,
        [t.player],
      )
    ).rows;
  }
  const bid = bids[0] ?? null;
  const onBlock = players.find((p) => p.id === t.player);
  return {
    tournamentId,
    tournamentName: t.name,
    kind: t.kind,
    settings,
    teams,
    players,
    currentId: t.player,
    bid,
    bids,
    categories,
    screen: t.screen,
    showTeamId: t.showTeam,
    breakText: t.breakText,
    sponsorUrl: uploadUrl(t.sponsor),
    publicLive: t.live,
    playerList: t.playerList,
    ownerBids: t.ownerBids,
    now: t.now,
    timerFrom: t.timerFrom,
    nextBid: bid ? bid.amount + stepAt(settings, bid.amount) : onBlock?.basePrice ?? settings.basePrice,
    lastResultId: t.last,
    version: `${t.updated ?? ""}|${bid?.amount ?? ""}|${t.player ?? ""}`,
  };
}

// The auction as people without a sign-in may see it: no phone numbers.
export const publicState = (s: AuctionState): AuctionState => ({ ...s, teams: s.teams.map((t) => ({ ...t, ownerPhone: "" })) });

// The public live page asks every few seconds from every phone watching, so one answer is shared for a second.
const recent = new Map<string, { at: number; state: Promise<AuctionState | null> }>();
export async function getPublicAuction(tournamentId: string): Promise<AuctionState | null> {
  if (!isUuid(tournamentId)) return null;
  await connection(); // the time is read below, so never while pages are being built
  const key = tournamentId.toLowerCase();
  let hit = recent.get(key);
  if (!hit || Date.now() - hit.at > 1000) {
    if (recent.size > 100) recent.clear();
    hit = { at: Date.now(), state: getAuctionState(key) };
    recent.set(key, hit);
  }
  const { at } = hit;
  const s = await hit.state;
  return s && s.publicLive && s.kind === "open" ? { ...publicState(s), now: s.now + (Date.now() - at) } : null;
}

// The public list of players, or null unless the organiser has switched it on.
export async function getPublicPlayers(tournamentId: string): Promise<AuctionState | null> {
  const s = await getAuctionState(tournamentId);
  return s && s.playerList && s.kind === "open" ? publicState(s) : null;
}

// Whose private bidding link this is, or null when the link isn't genuine.
export async function teamForBidKey(key: string): Promise<{ teamId: string; tournamentId: string; name: string; open: boolean } | null> {
  if (!/^[A-Za-z0-9_-]{22}$/.test(key)) return null;
  const { rows } = await query<{ teamId: string; tournamentId: string; name: string; open: boolean }>(
    `SELECT a.id AS "teamId", a.tournament_id AS "tournamentId", a.name, (t.auction_owner_bids AND t.kind = 'open') AS open
     FROM auction_teams a JOIN tournaments t ON t.id = a.tournament_id WHERE a.bid_key = $1`,
    [key],
  );
  return rows[0] ?? null;
}

// Registrations staff haven't confirmed or rejected yet: those players aren't in the auction.
export async function countPendingPlayers(tournamentId: string): Promise<number> {
  const { rows } = await query<{ n: number }>("SELECT count(*)::int AS n FROM tournament_registrations WHERE tournament_id = $1 AND team_id IS NULL AND status = 'pending'", [tournamentId]);
  return rows[0].n;
}

// Each team's bidding link, for the auction page only. Never part of the auction state, which other people see.
export async function getBidPaths(tournamentId: string): Promise<Record<string, string>> {
  const { rows } = await query<{ id: string; key: string }>("SELECT id, bid_key AS key FROM auction_teams WHERE tournament_id = $1 AND bid_key IS NOT NULL", [tournamentId]);
  return Object.fromEntries(rows.map((r) => [r.id, `/bid/${r.key}`]));
}

// Player photos are private, except while the organiser shares the auction outside the staff app.
export async function isSharedAuctionPhoto(fileId: string): Promise<boolean> {
  const { rows } = await query(
    `SELECT 1 FROM tournament_registrations r JOIN tournaments t ON t.id = r.tournament_id
     WHERE r.photo_id = $1 AND r.team_id IS NULL AND t.kind = 'open' AND (t.auction_public OR t.auction_owner_bids OR t.auction_player_list)
       AND (r.status = 'confirmed' OR r.auction_status = 'sold' OR r.id = t.auction_player_id) LIMIT 1`,
    [fileId],
  );
  return rows.length > 0;
}
