"use server";

import { refresh } from "next/cache";
import { isValidPhone, phoneKey } from "@/app/bill/phone";
import { randomBytes } from "node:crypto";
import { auctionUser, getAuctionState, maxBidFor, teamForBidKey, type AuctionState, type AuctionTeam } from "@/lib/auction";
import { BREAK_TEXT_MAX, RESET_WORD, categoryLimit, MAX_CATEGORIES, MAX_STEPS, RETAINED_AS, RETAINED_LABELS, SCREENS, type BidStep, type RetainedAs, type Screen } from "@/lib/auction-rules";
import { writeAudit } from "@/lib/audit";
import { withTransaction, type PoolClient } from "@/lib/db";
import { isUuid } from "@/lib/documents";
import { AUCTION_LIMITS, IMAGE_TYPES, LIMITS, NEW_PLAYER, PLAYER_ROLES, points } from "@/lib/tournament-options";
import { readUpload, saveUpload, type CheckedFile } from "@/lib/uploads";

export type AuctionResult = { error: string } | void;
export type AuctionFormState = { error?: string; saved?: boolean } | undefined;

// Runs `fn` with the tournament locked, after checking the user may run its auction.
// `fn` returns an error message, or nothing when it worked.
async function inAuction(
  tournamentId: string,
  fn: (db: PoolClient, s: AuctionState, actor: string) => Promise<string | void>,
): Promise<AuctionResult> {
  const user = await auctionUser(tournamentId);
  if (!user) return { error: "This tournament no longer exists." };
  const r = await locked(tournamentId, user.username, fn);
  if (!r) refresh();
  return r;
}

async function locked(
  tournamentId: string,
  actor: string,
  fn: (db: PoolClient, s: AuctionState, actor: string) => Promise<string | void>,
): Promise<AuctionResult> {
  const error = await withTransaction(async (db) => {
    const lock = await db.query<{ kind: string }>("SELECT kind FROM tournaments WHERE id = $1 FOR UPDATE", [tournamentId]);
    if (!lock.rows[0]) return "This tournament no longer exists.";
    if (lock.rows[0].kind !== "open") return "Auctions are only for open (player auction) tournaments.";
    const s = (await getAuctionState(tournamentId, db))!;
    const err = await fn(db, s, actor);
    if (err) return err;
    await db.query("UPDATE tournaments SET auction_updated_at = clock_timestamp() WHERE id = $1", [tournamentId]);
  });
  if (error) return { error };
}

// Restarts the bid clock. Used in every change that gives teams fresh time to bid, so the live screens
// also go back from a team's details to the bidding.
const restartClock = (db: PoolClient, id: string) => db.query("UPDATE tournaments SET auction_timer_from = clock_timestamp(), auction_show_team_id = NULL WHERE id = $1", [id]);
const newBidKey = () => randomBytes(16).toString("base64url");

const int = (v: FormDataEntryValue | null) => {
  const n = Number(String(v ?? "").replace(/[,\s]/g, ""));
  return Number.isInteger(n) ? n : NaN;
};

// Purse, base price, bid step and squad sizes.
export async function saveAuctionSettings(tournamentId: string, _prev: AuctionFormState, fd: FormData): Promise<AuctionFormState> {
  const purse = int(fd.get("purse"));
  const base = int(fd.get("basePrice"));
  const inc = int(fd.get("increment"));
  const min = int(fd.get("minSquad"));
  const max = int(fd.get("maxSquad"));
  const inRange = (n: number, lo: number, hi: number) => Number.isInteger(n) && n >= lo && n <= hi;
  if (!inRange(purse, 1, AUCTION_LIMITS.maxPoints)) return { error: "Enter each team's purse in points." };
  if (!inRange(base, 1, purse)) return { error: "The base price must be at least 1 point and no more than the purse." };
  if (!inRange(inc, 1, purse)) return { error: "Enter the bid step in points." };
  if (!inRange(max, 1, 40)) return { error: "The most players per team must be 1 to 40." };
  if (!inRange(min, 0, max)) return { error: "The fewest players per team can't be more than the most." };
  const timer = int(fd.get("timer"));
  if (!inRange(timer, 0, 300)) return { error: "The bid clock must be 0 to 300 seconds. 0 means no clock." };
  const unsoldBase = String(fd.get("unsoldBase") ?? "").trim() ? int(fd.get("unsoldBase")) : null;
  if (unsoldBase !== null && !inRange(unsoldBase, 1, purse)) return { error: "The base price for returning unsold players must be 1 point or more, or blank." };
  const [reserve, stopLate, ask] = ["reserve", "stopLate", "confirm"].map((k) => fd.get(k) === "on");
  const steps: BidStep[] = [];
  for (let i = 0; i < MAX_STEPS; i++) {
    const [f, st] = [String(fd.get(`from${i}`) ?? "").trim(), String(fd.get(`step${i}`) ?? "").trim()];
    if (!f && !st) continue;
    const x = { from: int(f), step: int(st) };
    if (!f || !st || !inRange(x.from, 1, AUCTION_LIMITS.maxPoints) || !inRange(x.step, 1, purse)) return { error: "For each bigger bid step, enter both the price and the step." };
    if (steps.some((y) => y.from === x.from)) return { error: `There are two bid steps from ${points(x.from)}. Keep one.` };
    steps.push(x);
  }
  steps.sort((a, b) => a.from - b.from);
  const roleMin: Record<string, number> = {};
  for (const [i, role] of PLAYER_ROLES.entries()) {
    const n = int(fd.get(`role${i}`) || "0");
    if (!inRange(n, 0, max)) return { error: "The fewest of each player type must be 0 or more, and fit in the squad." };
    if (n) roleMin[role] = n;
  }
  if (Object.values(roleMin).reduce((a, b) => a + b, 0) > max) return { error: `The fewest of each player type add up to more than ${max} players.` };
  if (reserve && min * base > purse) return { error: `A purse of ${points(purse)} can't buy ${min} players at the base price of ${points(base)}.` };

  const r = await inAuction(tournamentId, async (db, s) => {
    const over = s.teams.find((t) => t.spent > (t.ownPurse ?? purse) || t.squad > max);
    if (over) return `${over.name} has already bought ${over.squad} players for ${points(over.spent)}. Keep the purse and squad size above that.`;
    await db.query(
      `UPDATE tournaments SET auction_purse = $2, auction_base_price = $3, auction_increment = $4, auction_min_squad = $5, auction_max_squad = $6,
              auction_timer = $7, auction_steps = $8, auction_role_min = $9,
              auction_unsold_base = $10, auction_reserve = $11, auction_stop_late = $12, auction_confirm = $13
       WHERE id = $1`,
      [tournamentId, purse, base, inc, min, max, timer, JSON.stringify(steps), JSON.stringify(roleMin), unsoldBase, reserve, stopLate, ask],
    );
  });
  return r ? { error: r.error } : { saved: true };
}

// Add a team (teamId = null) or change one. Its captain and icon player can be put in at the same time.
// The icon player can be someone who never registered: their name, photo and player type are enough.
export async function saveAuctionTeam(tournamentId: string, teamId: string | null, _prev: AuctionFormState, fd: FormData): Promise<AuctionFormState> {
  const name = String(fd.get("name") ?? "").trim().replace(/\s+/g, " ").slice(0, AUCTION_LIMITS.teamName);
  const ownerName = String(fd.get("ownerName") ?? "").trim().slice(0, AUCTION_LIMITS.ownerName);
  const ownerPhone = String(fd.get("ownerPhone") ?? "").trim().slice(0, 20);
  if (name.length < 2) return { error: "Enter the team name." };
  if (ownerPhone && !isValidPhone(ownerPhone)) return { error: "Enter a valid 10-digit mobile number, or leave it blank." };
  if (teamId !== null && !isUuid(teamId)) return { error: "This team no longer exists." };
  const ownPurse = String(fd.get("purse") ?? "").trim() ? int(fd.get("purse")) : null;
  if (ownPurse !== null && !(ownPurse >= 1 && ownPurse <= AUCTION_LIMITS.maxPoints)) return { error: "Enter this team's purse in points, or leave it blank." };
  const logo = await readUpload(fd.get("logo"), "Team logo", IMAGE_TYPES);
  if (logo.kind === "error") return { error: logo.error };
  const removeLogo = fd.get("removeLogo") === "on";
  const chosen = (["captain", "icon"] as const).flatMap((as) => {
    const playerId = String(fd.get(`${as}Id`) ?? "");
    return playerId && playerId !== NEW_PLAYER ? [{ playerId, as, price: int(fd.get(`${as}Price`) || "0") }] : [];
  });
  let newIcon: NewPlayer | null = null;
  if (fd.get("iconId") === NEW_PLAYER) {
    const playerName = String(fd.get("iconName") ?? "").trim().replace(/\s+/g, " ").slice(0, LIMITS.playerName);
    const role = String(fd.get("iconRole") ?? "");
    const price = int(fd.get("iconPrice") || "0");
    if (playerName.length < 2) return { error: "Enter the icon player's name." };
    if (!(PLAYER_ROLES as readonly string[]).includes(role)) return { error: "Choose the icon player's player type." };
    if (!(price >= 0 && price <= AUCTION_LIMITS.maxPoints)) return { error: "Enter the icon player's price in points, or 0." };
    const photo = await readUpload(fd.get("iconPhoto"), "Icon player's photo", IMAGE_TYPES);
    if (photo.kind === "error") return { error: photo.error };
    if (photo.kind === "empty") return { error: "Choose a photo of the icon player." };
    newIcon = { name: playerName, role, price, photo };
  }

  const r = await inAuction(tournamentId, async (db, s, actor) => {
    const clash = s.teams.find((t) => t.id !== teamId && t.name.toLowerCase() === name.toLowerCase());
    if (clash) return `There's already a team called ${clash.name}.`;
    // Check the players before saving anything, so a mistake doesn't leave a half-made team.
    if (chosen.length === 2 && chosen[0].playerId === chosen[1].playerId) return "Choose different players as captain and icon player.";
    const totals = { id: "new", spent: 0, squad: 0, ...s.teams.find((t) => t.id === teamId), name, purse: ownPurse ?? s.settings.purse };
    if (totals.spent > totals.purse) return `${name} has already spent ${points(totals.spent)}. Its purse can't be less than that.`;
    for (const c of chosen) {
      const no = cantRetain(s, totals, c.playerId, c.as, c.price);
      if (no) return no;
      totals.spent += c.price;
      totals.squad += 1;
      // Counted as theirs from here on, so the second player is checked against the category limit too.
      Object.assign(s.players.find((p) => p.id === c.playerId)!, { status: "sold", teamId: totals.id });
    }
    if (newIcon) {
      const same = s.players.find((p) => p.teamId === totals.id && p.name.toLowerCase() === newIcon.name.toLowerCase());
      if (same) return `${name} already has a player called ${same.name}.`;
      const no = cantBuy(s, totals, null, newIcon.price);
      if (no) return no.replace("this player", newIcon.name);
    }
    let savedId = teamId;
    const logoId = logo.kind === "file" ? await saveUpload(db, "team_logo", logo) : null;
    const phone = ownerPhone ? phoneKey(ownerPhone) : "";
    if (teamId) {
      const old = await db.query<{ logo_id: string | null }>("SELECT logo_id FROM auction_teams WHERE id = $1 AND tournament_id = $2 FOR UPDATE", [teamId, tournamentId]);
      if (!old.rows[0]) return "This team no longer exists.";
      const oldLogo = old.rows[0].logo_id;
      const newLogo = logoId ?? (removeLogo ? null : oldLogo);
      await db.query("UPDATE auction_teams SET name = $2, owner_name = $3, owner_phone = $4, logo_id = $5, purse = $6 WHERE id = $1", [teamId, name, ownerName, phone, newLogo, ownPurse]);
      if (oldLogo && oldLogo !== newLogo) await db.query("DELETE FROM uploads WHERE id = $1", [oldLogo]);
    } else {
      if (s.teams.length >= AUCTION_LIMITS.maxTeams) return `An auction can have at most ${AUCTION_LIMITS.maxTeams} teams.`;
      const added = await db.query<{ id: string }>(
        "INSERT INTO auction_teams (tournament_id, name, owner_name, owner_phone, logo_id, bid_key, purse) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id",
        [tournamentId, name, ownerName, phone, logoId, newBidKey(), ownPurse],
      );
      savedId = added.rows[0].id;
    }
    const team = { id: savedId!, name };
    for (const c of chosen) await retain(db, s, actor, team, s.players.find((p) => p.id === c.playerId)!, c.as, c.price);
    if (newIcon) await retain(db, s, actor, team, { id: await addUnregistered(db, s, actor, newIcon), name: newIcon.name }, "icon", newIcon.price);
  });
  return r ? { error: r.error } : { saved: true };
}

type NewPlayer = { name: string; role: string; price: number; photo: CheckedFile };

// Someone who never registered gets a confirmed entry of their own, with the next registration number, so squads,
// the big screen and downloads treat them like everyone else. The tournament is locked, so numbers can't clash.
async function addUnregistered(db: PoolClient, s: AuctionState, actor: string, p: NewPlayer) {
  const photoId = await saveUpload(db, "player_photo", p.photo);
  const { rows } = await db.query<{ id: string }>(
    `INSERT INTO tournament_registrations (tournament_id, player_name, phone, email, photo_id, player_role, status, status_note, updated_by, reg_no)
     VALUES ($1, $2, '', '', $3, $4, 'confirmed', 'Added at the auction without registering', $5,
             (SELECT coalesce(max(reg_no), 0) + 1 FROM tournament_registrations WHERE tournament_id = $1))
     RETURNING id`,
    [s.tournamentId, p.name, photoId, p.role, actor],
  );
  return rows[0].id;
}

// Correct the name, player type or photo of someone added without registering.
export async function updateUnregistered(tournamentId: string, playerId: string, _prev: AuctionFormState, fd: FormData): Promise<AuctionFormState> {
  const name = String(fd.get("playerName") ?? "").trim().replace(/\s+/g, " ").slice(0, LIMITS.playerName);
  const role = String(fd.get("playerRole") ?? "");
  if (name.length < 2) return { error: "Enter the player's name." };
  if (!(PLAYER_ROLES as readonly string[]).includes(role)) return { error: "Choose the player type." };
  const photo = await readUpload(fd.get("photo"), "Player photo", IMAGE_TYPES);
  if (photo.kind === "error") return { error: photo.error };

  const r = await inAuction(tournamentId, async (db, s, actor) => {
    const player = s.players.find((p) => p.id === playerId && p.unregistered);
    if (!player) return NOT_UNREGISTERED;
    const same = player.teamId && s.players.find((p) => p.id !== playerId && p.teamId === player.teamId && p.name.toLowerCase() === name.toLowerCase());
    if (same) return `This team already has a player called ${same.name}.`;
    const old = await db.query<{ photo_id: string }>("SELECT photo_id FROM tournament_registrations WHERE id = $1 FOR UPDATE", [playerId]);
    const photoId = photo.kind === "file" ? await saveUpload(db, "player_photo", photo) : null;
    if (!photoId && name === player.name && role === player.role) return;
    await db.query(
      "UPDATE tournament_registrations SET player_name = $2, player_role = $3, photo_id = coalesce($4, photo_id), updated_by = $5, updated_at = now() WHERE id = $1",
      [playerId, name, role, photoId, actor],
    );
    if (photoId) await db.query("DELETE FROM uploads WHERE id = $1", [old.rows[0].photo_id]);
    const changes = [name !== player.name && `name now ${name}`, role !== player.role && `player type now ${role}`, photoId && "new photo"].filter(Boolean).join(", ");
    await writeAudit(db, {
      customerId: null, entity: "tournament", entityId: tournamentId, action: "updated",
      summary: `Auction (${s.tournamentName}): ${player.name} (not registered) changed: ${changes}`, actor,
    });
  });
  return r ? { error: r.error } : { saved: true };
}

const NOT_UNREGISTERED = "This player is no longer here, or has registered. Reload the page.";

// Deletes someone added without registering, with their photo. If they're in a team, it gets their price back.
// Players who registered themselves can't be deleted here: they're rejected on the tournament page.
export async function deleteUnregistered(tournamentId: string, playerId: string): Promise<AuctionResult> {
  return inAuction(tournamentId, async (db, s, actor) => {
    const player = s.players.find((p) => p.id === playerId && p.unregistered);
    if (!player) return NOT_UNREGISTERED;
    if (s.currentId === playerId) return `${player.name} is on the block. Finish the bidding first.`;
    const gone = await db.query<{ photo_id: string; payment_proof_id: string | null }>(
      "DELETE FROM tournament_registrations WHERE id = $1 AND aadhaar_id IS NULL RETURNING photo_id, payment_proof_id",
      [playerId],
    );
    await db.query("DELETE FROM uploads WHERE id = ANY($1)", [gone.rows.flatMap((x) => [x.photo_id, x.payment_proof_id]).filter(Boolean)]);
    const team = s.teams.find((t) => t.id === player.teamId);
    await writeAudit(db, {
      customerId: null, entity: "tournament", entityId: tournamentId, action: "updated",
      summary: `Auction (${s.tournamentName}): ${player.name} (not registered) deleted${team ? ` from ${team.name}, ${points(player.price ?? 0)} returned` : ""}`, actor,
    });
  });
}

// Only teams that haven't bought or bid on anyone can be removed.
export async function deleteAuctionTeam(tournamentId: string, teamId: string): Promise<AuctionResult> {
  return inAuction(tournamentId, async (db, s) => {
    const team = s.teams.find((t) => t.id === teamId);
    if (!team) return "This team no longer exists.";
    if (team.squad > 0) return `${team.name} has bought players. Undo those sales first.`;
    if (s.bid?.teamId === teamId) return `${team.name} has the highest bid on the player on the block. Undo the bid first.`;
    await db.query("DELETE FROM auction_bids WHERE team_id = $1", [teamId]);
    const gone = await db.query<{ logo_id: string | null }>("DELETE FROM auction_teams WHERE id = $1 RETURNING logo_id", [teamId]);
    if (gone.rows[0]?.logo_id) await db.query("DELETE FROM uploads WHERE id = $1", [gone.rows[0].logo_id]);
  });
}

// Put a player on the block: a chosen one, or a random player not yet auctioned.
// `pool` "unsold" picks randomly from the players nobody bought, for a second round. `only` limits the
// pick to one player type or category. `order` "next" takes the lowest registration number instead of a random one.
export async function putOnBlock(
  tournamentId: string,
  playerId: string | null,
  pool: "available" | "unsold" = "available",
  only: { role?: string; categoryId?: string } = {},
  order: "random" | "next" = "random",
): Promise<AuctionResult> {
  return inAuction(tournamentId, async (db, s) => {
    if (s.teams.length < 2) return "Add at least two teams before starting.";
    if (s.currentId) {
      const cur = s.players.find((p) => p.id === s.currentId);
      return `${cur?.name ?? "A player"} is still on the block. Mark them sold or unsold first.`;
    }
    let player;
    if (playerId) {
      player = s.players.find((p) => p.id === playerId);
      if (!player) return "This player isn't in the auction pool.";
      if (player.status === "sold") return `${player.name} is already sold.`;
    } else {
      const left = s.players.filter((p) => p.status === pool && (!only.role || p.role === only.role) && (!only.categoryId || p.categoryId === only.categoryId));
      if (!left.length && (only.role || only.categoryId)) return "No players of this type are left.";
      if (!left.length) return pool === "unsold" ? "There are no unsold players." : "Every player has been auctioned.";
      player = left[order === "next" ? 0 : Math.floor(Math.random() * left.length)];
    }
    await db.query("DELETE FROM auction_bids WHERE registration_id = $1", [player.id]);
    await db.query("UPDATE tournaments SET auction_player_id = $2, auction_screen = 'live' WHERE id = $1", [tournamentId, player.id]);
    await restartClock(db, tournamentId);
  });
}

// Bids can come from the auctioneer and from owners' phones at the same moment. So every action on the
// player on the block says which player, and which highest bid (null = none), was on the screen that sent it.
const MOVED_ON = "The auction has moved on. Check the screen and try again.";
const stale = (s: AuctionState, playerId: string, bid: number | null) => s.currentId !== playerId || (s.bid?.amount ?? null) !== bid;
const NEW_BID = "A new bid came in just now. Check the highest bid and try again.";

// A team bids for the player on the block: the next step up, or a higher amount the auctioneer typed.
export async function placeBid(tournamentId: string, playerId: string, teamId: string, amount: number): Promise<AuctionResult> {
  return inAuction(tournamentId, (db, s, actor) => bidFor(db, s, actor, playerId, teamId, amount));
}

// An owner bids from their phone. The key in their private link says which team they are.
export async function ownerBid(key: string, playerId: string, amount: number): Promise<AuctionResult> {
  const team = await teamForBidKey(String(key));
  if (!team) return { error: "This link no longer works. Ask the organiser for a new one." };
  return locked(team.tournamentId, `${team.name} (owner)`, async (db, s, actor) => {
    if (!s.ownerBids) return "Bidding from phones is switched off. Bid in the room instead.";
    // Read again now the auction is locked, in case the organiser has just replaced the link.
    const now = await db.query("SELECT 1 FROM auction_teams WHERE id = $1 AND bid_key = $2", [team.teamId, key]);
    if (!now.rows[0]) return "This link no longer works. Ask the organiser for a new one.";
    // Half a second is allowed for the bid to travel.
    if (s.settings.stopLate && s.settings.timer > 0 && s.timerFrom !== null && s.now - s.timerFrom > s.settings.timer * 1000 + 500) return "Time's up for this bid.";
    return bidFor(db, s, actor, playerId, team.teamId, amount);
  });
}

async function bidFor(db: PoolClient, s: AuctionState, actor: string, playerId: string, teamId: string, bid: number): Promise<string | void> {
  if (!s.currentId) return "There's no player on the block.";
  if (s.currentId !== playerId) return MOVED_ON;
  const team = s.teams.find((t) => t.id === teamId);
  if (!team) return "This team no longer exists.";
  if (s.bid?.teamId === teamId) return `${team.name} already has the highest bid.`;
  if (team.full) return `${team.name} already has ${s.settings.maxSquad} players, the most allowed.`;
  const limit = categoryLimit(s, teamId, playerId);
  if (limit) return `${team.name} can't bid: ${limit.toLowerCase()} per team.`;
  if (!Number.isInteger(bid) || bid < s.nextBid) return `The next bid must be at least ${points(s.nextBid)}.`;
  if (bid > team.maxBid) {
    return `${team.name} can bid at most ${points(team.maxBid)}: it has ${points(team.purseLeft)} left${s.settings.reserve ? " and must keep the base price for the rest of its squad" : ""}.`;
  }
  await db.query("INSERT INTO auction_bids (tournament_id, registration_id, team_id, amount, actor) VALUES ($1, $2, $3, $4, $5)", [
    s.tournamentId, s.currentId, teamId, bid, actor,
  ]);
  await restartClock(db, s.tournamentId);
}

// Takes back the latest bid on the player on the block (a mis-click).
export async function undoBid(tournamentId: string, playerId: string, seenBid: number): Promise<AuctionResult> {
  return inAuction(tournamentId, async (db, s) => {
    if (!s.currentId || !s.bid) return "There's no bid to undo.";
    if (stale(s, playerId, seenBid)) return NEW_BID;
    await db.query(
      "DELETE FROM auction_bids WHERE id = (SELECT id FROM auction_bids WHERE registration_id = $1 ORDER BY id DESC LIMIT 1)",
      [s.currentId],
    );
    await restartClock(db, tournamentId);
  });
}

// Hammer down: the player goes to the highest bidder.
export async function sellPlayer(tournamentId: string, playerId: string, seenBid: number): Promise<AuctionResult> {
  return inAuction(tournamentId, async (db, s, actor) => {
    if (!s.currentId) return "There's no player on the block.";
    if (!s.bid) return "Nobody has bid. Mark the player unsold instead.";
    if (stale(s, playerId, seenBid)) return NEW_BID;
    const team = s.teams.find((t) => t.id === s.bid!.teamId)!;
    const player = s.players.find((p) => p.id === s.currentId)!;
    await db.query(
      `UPDATE tournament_registrations SET auction_status = 'sold', auction_team_id = $2, auction_retained_as = NULL, sold_price = $3, sold_at = now() WHERE id = $1`,
      [s.currentId, team.id, s.bid.amount],
    );
    await db.query("UPDATE tournaments SET auction_player_id = NULL, auction_show_team_id = NULL, auction_last_result_id = $2 WHERE id = $1", [tournamentId, s.currentId]);
    await writeAudit(db, {
      customerId: null, entity: "tournament", entityId: tournamentId, action: "updated",
      summary: `Auction (${s.tournamentName}): ${player.name} sold to ${team.name} for ${points(s.bid.amount)}`, actor,
    });
  });
}

// Nobody bought the player (or nobody bid). They can come back in a later round.
export async function unsoldPlayer(tournamentId: string, playerId: string, seenBid: number | null): Promise<AuctionResult> {
  return inAuction(tournamentId, async (db, s) => {
    if (!s.currentId) return "There's no player on the block.";
    if (stale(s, playerId, seenBid)) return NEW_BID;
    await db.query(
      `UPDATE tournament_registrations SET auction_status = 'unsold', auction_team_id = NULL, auction_retained_as = NULL, sold_price = NULL, sold_at = now() WHERE id = $1`,
      [s.currentId],
    );
    await db.query("DELETE FROM auction_bids WHERE registration_id = $1", [s.currentId]);
    await db.query("UPDATE tournaments SET auction_player_id = NULL, auction_show_team_id = NULL, auction_last_result_id = $2 WHERE id = $1", [tournamentId, s.currentId]);
  });
}

// Takes the player off the block without a result (put up by mistake).
export async function withdrawPlayer(tournamentId: string, playerId: string, seenBid: number | null): Promise<AuctionResult> {
  return inAuction(tournamentId, async (db, s) => {
    if (!s.currentId) return "There's no player on the block.";
    if (stale(s, playerId, seenBid)) return NEW_BID;
    await db.query("DELETE FROM auction_bids WHERE registration_id = $1", [s.currentId]);
    await db.query("UPDATE tournaments SET auction_player_id = NULL, auction_show_team_id = NULL WHERE id = $1", [tournamentId]);
  });
}

// The hammer came down too soon: takes the sale back and carries on bidding from the same bids.
export async function reopenBidding(tournamentId: string, playerId: string): Promise<AuctionResult> {
  return inAuction(tournamentId, async (db, s, actor) => {
    if (s.currentId) return "Finish with the player on the block first.";
    const player = s.players.find((p) => p.id === playerId);
    if (!player || player.status !== "sold" || player.retainedAs) return "Only a player just sold in the auction can be reopened.";
    const team = s.teams.find((t) => t.id === player.teamId);
    await db.query(
      `UPDATE tournament_registrations SET auction_status = 'available', auction_team_id = NULL, sold_price = NULL, sold_at = NULL WHERE id = $1`,
      [playerId],
    );
    await db.query("UPDATE tournaments SET auction_player_id = $2, auction_screen = 'live', auction_last_result_id = NULL WHERE id = $1", [tournamentId, playerId]);
    await restartClock(db, tournamentId);
    await writeAudit(db, {
      customerId: null, entity: "tournament", entityId: tournamentId, action: "updated",
      summary: `Auction (${s.tournamentName}): sale of ${player.name} to ${team?.name ?? "a team"} for ${points(player.price ?? 0)} undone, bidding reopened`, actor,
    });
  });
}

// After a practice run: everyone goes back to "not auctioned yet". Teams, rules, categories, captains and
// other players added without bidding all stay.
export async function resetAuction(tournamentId: string, typed: string): Promise<AuctionResult> {
  if (String(typed).trim().toUpperCase() !== RESET_WORD) return { error: `Type ${RESET_WORD} to start over.` };
  return inAuction(tournamentId, async (db, s, actor) => {
    const sold = s.players.filter((p) => p.status === "sold" && !p.retainedAs).length;
    await db.query("DELETE FROM auction_bids WHERE tournament_id = $1", [tournamentId]);
    await db.query(
      `UPDATE tournament_registrations SET auction_status = 'available', auction_team_id = NULL, sold_price = NULL, sold_at = NULL
       WHERE tournament_id = $1 AND auction_retained_as IS NULL AND auction_status <> 'available'`,
      [tournamentId],
    );
    await db.query("UPDATE tournaments SET auction_player_id = NULL, auction_last_result_id = NULL, auction_timer_from = NULL, auction_show_team_id = NULL, auction_screen = 'live' WHERE id = $1", [tournamentId]);
    await writeAudit(db, {
      customerId: null, entity: "tournament", entityId: tournamentId, action: "updated",
      summary: `Auction (${s.tournamentName}): started over, ${sold} sales cleared`, actor,
    });
  });
}

// Undo a sale or an unsold call: the player goes back to "not auctioned yet" and the team gets the points back.
export async function undoResult(tournamentId: string, playerId: string): Promise<AuctionResult> {
  return inAuction(tournamentId, async (db, s, actor) => {
    const player = s.players.find((p) => p.id === playerId);
    if (!player || player.status === "available") return "This player hasn't been auctioned.";
    if (s.currentId === playerId) return "This player is on the block. Finish the bidding first.";
    const team = s.teams.find((t) => t.id === player.teamId);
    await db.query(
      `UPDATE tournament_registrations SET auction_status = 'available', auction_team_id = NULL, auction_retained_as = NULL, sold_price = NULL, sold_at = NULL WHERE id = $1`,
      [playerId],
    );
    await db.query("DELETE FROM auction_bids WHERE registration_id = $1", [playerId]);
    await db.query("UPDATE tournaments SET auction_last_result_id = NULL WHERE id = $1 AND auction_last_result_id = $2", [tournamentId, playerId]);
    if (player.status === "sold") {
      await writeAudit(db, {
        customerId: null, entity: "tournament", entityId: tournamentId, action: "updated",
        summary: `Auction (${s.tournamentName}): sale of ${player.name} to ${team?.name ?? "a team"} for ${points(player.price ?? 0)} undone`, actor,
      });
    }
  });
}

type Buyer = Pick<AuctionTeam, "id" | "name" | "purse" | "spent" | "squad">;

// Why a team can't take a player at this price, or null when it can. `already` is what it paid for the
// player if they're in its squad now, so they aren't counted twice.
function cantBuy(s: AuctionState, team: Buyer, playerId: string | null, price: number, already: number | null = null): string | null {
  const spent = team.spent - (already ?? 0);
  const squad = team.squad - (already === null ? 0 : 1);
  if (squad >= s.settings.maxSquad) return `${team.name} already has ${s.settings.maxSquad} players, the most allowed.`;
  const limit = categoryLimit(s, team.id, playerId);
  if (limit) return `${team.name} can't take this player: ${limit.toLowerCase()} per team.`;
  const max = maxBidFor(s.settings, { purse: team.purse, spent, squad });
  return price > max ? `${team.name} can pay at most ${points(max)} for this player.` : null;
}

// Correct a result after the hammer: move a sold player to another team, change the price, or
// switch between sold and unsold. The purse and squad limits are checked as if the player
// weren't in their current team.
export async function editResult(
  tournamentId: string,
  playerId: string,
  change: { status: "sold" | "unsold"; teamId?: string; price?: number },
): Promise<AuctionResult> {
  return inAuction(tournamentId, async (db, s, actor) => {
    const player = s.players.find((p) => p.id === playerId);
    if (!player || player.status === "available") return "This player hasn't been auctioned.";
    if (s.currentId === playerId) return "This player is on the block. Finish the bidding first.";
    const fromTeam = s.teams.find((t) => t.id === player.teamId);
    const before = player.status === "sold" ? `sold to ${fromTeam?.name ?? "a team"} for ${points(player.price ?? 0)}` : "unsold";

    if (change.status === "unsold") {
      if (player.status === "unsold") return;
      await db.query(
        `UPDATE tournament_registrations SET auction_status = 'unsold', auction_team_id = NULL, auction_retained_as = NULL, sold_price = NULL, sold_at = now() WHERE id = $1`,
        [playerId],
      );
    } else {
      const team = s.teams.find((t) => t.id === change.teamId);
      if (!team) return "Choose the team that bought the player.";
      const price = change.price;
      if (!Number.isInteger(price) || price! < (player.retainedAs ? 0 : 1) || price! > AUCTION_LIMITS.maxPoints) return "Enter the price in points.";
      const same = player.status === "sold" && player.teamId === team.id;
      const over = cantBuy(s, team, playerId, price!, same ? player.price ?? 0 : null);
      if (over) return over;
      if (same && price === player.price) return;
      await db.query(
        `UPDATE tournament_registrations SET auction_status = 'sold', auction_team_id = $2, sold_price = $3,
                sold_at = CASE WHEN auction_status = 'sold' THEN sold_at ELSE now() END WHERE id = $1`,
        [playerId, team.id, price],
      );
    }
    const t = s.teams.find((x) => x.id === change.teamId);
    const after = change.status === "sold" ? `sold to ${t?.name} for ${points(change.price ?? 0)}` : "unsold";
    await writeAudit(db, {
      customerId: null, entity: "tournament", entityId: tournamentId, action: "updated",
      summary: `Auction (${s.tournamentName}): ${player.name} changed from ${before} to ${after}`, actor,
    });
  });
}

// Captains, icon players and owners go straight into a team at an agreed price, without bidding.
// The price comes out of the team's purse; it can be 0.
export async function retainPlayer(tournamentId: string, playerId: string, to: { teamId: string; as: RetainedAs; price: number }): Promise<AuctionResult> {
  return inAuction(tournamentId, async (db, s, actor) => {
    const team = s.teams.find((t) => t.id === to.teamId);
    if (!team) return "Choose a team.";
    const no = cantRetain(s, team, playerId, to.as, to.price);
    if (no) return no;
    await retain(db, s, actor, team, s.players.find((p) => p.id === playerId)!, to.as, to.price);
  });
}

// Why a player can't go straight into a team, or null when they can.
function cantRetain(s: AuctionState, team: Buyer, playerId: string, as: RetainedAs, price: number): string | null {
  const player = s.players.find((p) => p.id === playerId);
  if (!player) return "Choose a player from the list.";
  if (player.status === "sold") return `${player.name} is already in a team. Send them back to the pool first.`;
  if (s.currentId === playerId) return `${player.name} is on the block. Finish the bidding first.`;
  if (!RETAINED_AS.includes(as)) return "Choose captain, icon player, owner or retained.";
  if (!Number.isInteger(price) || price < 0 || price > AUCTION_LIMITS.maxPoints) return "Enter the player's price in points, or 0.";
  return cantBuy(s, team, playerId, price)?.replace("this player", player.name) ?? null;
}

// clock_timestamp, not now: a captain and icon player added together keep their order.
async function retain(db: PoolClient, s: AuctionState, actor: string, team: { id: string; name: string }, player: { id: string; name: string }, as: RetainedAs, price: number) {
  await db.query(
    `UPDATE tournament_registrations SET auction_status = 'sold', auction_team_id = $2, sold_price = $3, auction_retained_as = $4, sold_at = clock_timestamp() WHERE id = $1`,
    [player.id, team.id, price, as],
  );
  await writeAudit(db, {
    customerId: null, entity: "tournament", entityId: s.tournamentId, action: "updated",
    summary: `Auction (${s.tournamentName}): ${player.name} added to ${team.name} as ${RETAINED_LABELS[as].toLowerCase()} for ${points(price)}`, actor,
  });
}

// Add (id = null) or change a player category. Its base price is optional.
export async function saveCategory(tournamentId: string, id: string | null, rawName: string, basePrice: number | null, maxPerTeam: number | null): Promise<AuctionResult> {
  return inAuction(tournamentId, async (db, s) => {
    const name = String(rawName).trim().replace(/\s+/g, " ").slice(0, 30);
    if (!name) return "Enter the category name, e.g. A.";
    if (basePrice !== null && (!Number.isInteger(basePrice) || basePrice < 1 || basePrice > s.settings.purse)) return "The base price must be 1 point or more, and within the purse.";
    if (maxPerTeam !== null && !(Number.isInteger(maxPerTeam) && maxPerTeam >= 1 && maxPerTeam <= 40)) return "The most per team must be 1 to 40, or blank for no limit.";
    if (s.categories.some((c) => c.id !== id && c.name.toLowerCase() === name.toLowerCase())) return `There's already a category called ${name}.`;
    if (id) {
      if (!s.categories.some((c) => c.id === id)) return "This category no longer exists.";
      await db.query("UPDATE auction_categories SET name = $2, base_price = $3, max_per_team = $4 WHERE id = $1", [id, name, basePrice, maxPerTeam]);
    } else {
      if (s.categories.length >= MAX_CATEGORIES) return `You can have at most ${MAX_CATEGORIES} categories.`;
      await db.query("INSERT INTO auction_categories (tournament_id, name, base_price, max_per_team) VALUES ($1, $2, $3, $4)", [tournamentId, name, basePrice, maxPerTeam]);
    }
  });
}

// Its players stay in the auction, without a category.
export async function deleteCategory(tournamentId: string, id: string): Promise<AuctionResult> {
  return inAuction(tournamentId, async (db, s) => {
    if (!s.categories.some((c) => c.id === id)) return "This category no longer exists.";
    await db.query("DELETE FROM auction_categories WHERE id = $1", [id]);
  });
}

// A player's category and own base price. Both are optional (null).
export async function setPlayerPricing(tournamentId: string, playerId: string, to: { categoryId: string | null; basePrice: number | null }): Promise<AuctionResult> {
  return inAuction(tournamentId, async (db, s) => {
    if (!s.players.some((p) => p.id === playerId)) return "This player isn't in the auction pool.";
    if (to.categoryId !== null && !s.categories.some((c) => c.id === to.categoryId)) return "This category no longer exists.";
    if (to.basePrice !== null && (!Number.isInteger(to.basePrice) || to.basePrice < 1 || to.basePrice > s.settings.purse)) return "The base price must be 1 point or more, and within the purse.";
    await db.query("UPDATE tournament_registrations SET auction_category_id = $2, auction_base_price = $3 WHERE id = $1", [playerId, to.categoryId, to.basePrice]);
  });
}

// Restart the bid clock, or stop it (someone needs a moment). The next bid starts it again.
export async function setClock(tournamentId: string, on: boolean): Promise<AuctionResult> {
  return inAuction(tournamentId, async (db) => {
    if (on) await restartClock(db, tournamentId);
    else await db.query("UPDATE tournaments SET auction_timer_from = NULL WHERE id = $1", [tournamentId]);
  });
}

// What the big screen shows between players. Putting up a player always goes back to the live auction.
export async function setScreen(tournamentId: string, screen: Screen, breakText?: string): Promise<AuctionResult> {
  return inAuction(tournamentId, async (db, s) => {
    if (!SCREENS.includes(screen)) return "Choose what the big screen should show.";
    if (s.currentId && screen !== "live") return "Finish with the player on the block first.";
    await db.query("UPDATE tournaments SET auction_screen = $2, auction_show_team_id = NULL, auction_break_text = coalesce($3, auction_break_text) WHERE id = $1", [
      tournamentId, screen, breakText === undefined ? null : String(breakText).trim().slice(0, BREAK_TEXT_MAX),
    ]);
  });
}

// Shows one team's purse and players on the big screen, live page and stream overlay (null = stop showing it).
// It also ends by itself when a bid comes in, a player comes up or goes, or another screen is chosen.
export async function showTeam(tournamentId: string, teamId: string | null): Promise<AuctionResult> {
  return inAuction(tournamentId, async (db, s) => {
    if (teamId !== null && !s.teams.some((t) => t.id === teamId)) return "This team no longer exists.";
    await db.query("UPDATE tournaments SET auction_show_team_id = $2 WHERE id = $1", [tournamentId, teamId]);
  });
}

// The sponsor's logo on the break and starting screens.
export async function saveSponsor(tournamentId: string, _prev: AuctionFormState, fd: FormData): Promise<AuctionFormState> {
  const logo = await readUpload(fd.get("sponsor"), "Sponsor logo", IMAGE_TYPES);
  if (logo.kind === "error") return { error: logo.error };
  if (logo.kind === "empty" && fd.get("remove") !== "on") return { error: "Choose a logo first." };
  const r = await inAuction(tournamentId, async (db) => {
    const old = await db.query<{ id: string | null }>("SELECT auction_sponsor_id AS id FROM tournaments WHERE id = $1", [tournamentId]);
    const id = logo.kind === "file" ? await saveUpload(db, "sponsor_logo", logo) : null;
    await db.query("UPDATE tournaments SET auction_sponsor_id = $2 WHERE id = $1", [tournamentId, id]);
    if (old.rows[0]?.id) await db.query("DELETE FROM uploads WHERE id = $1", [old.rows[0].id]);
  });
  return r ? { error: r.error } : { saved: true };
}

// What can be shared outside the staff app, and the column that switches each on or off.
const SHARED = {
  players: { column: "auction_player_list", label: "public player list" },
  public: { column: "auction_public", label: "public live page" },
  owners: { column: "auction_owner_bids", label: "bidding from owners' phones" },
} as const;

// Switch one of them on or off.
export async function setSharing(tournamentId: string, what: keyof typeof SHARED, on: boolean): Promise<AuctionResult> {
  const share = Object.hasOwn(SHARED, what) ? SHARED[what] : null;
  if (!share) return { error: "Choose what to share." };
  return inAuction(tournamentId, async (db, s, actor) => {
    await db.query(`UPDATE tournaments SET ${share.column} = $2 WHERE id = $1`, [tournamentId, on === true]);
    if (what === "owners" && on) {
      // Teams added before this feature have no key yet.
      for (const t of s.teams) await db.query("UPDATE auction_teams SET bid_key = $2 WHERE id = $1 AND bid_key IS NULL", [t.id, newBidKey()]);
    }
    await writeAudit(db, {
      customerId: null, entity: "tournament", entityId: tournamentId, action: "updated",
      summary: `Auction (${s.tournamentName}): ${share.label} switched ${on ? "on" : "off"}`, actor,
    });
  });
}

// A new bidding link for one team; the old one stops working at once.
export async function renewBidLink(tournamentId: string, teamId: string): Promise<AuctionResult> {
  return inAuction(tournamentId, async (db, s) => {
    if (!s.teams.some((t) => t.id === teamId)) return "This team no longer exists.";
    await db.query("UPDATE auction_teams SET bid_key = $2 WHERE id = $1", [teamId, newBidKey()]);
  });
}
