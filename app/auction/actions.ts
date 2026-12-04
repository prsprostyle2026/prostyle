"use server";

import { refresh } from "next/cache";
import { isValidPhone, phoneKey } from "@/app/bill/phone";
import { auctionUser, getAuctionState, type AuctionState } from "@/lib/auction";
import { writeAudit } from "@/lib/audit";
import { withTransaction, type PoolClient } from "@/lib/db";
import { isUuid } from "@/lib/documents";
import { AUCTION_LIMITS, IMAGE_TYPES, points } from "@/lib/tournament-options";
import { readUpload, saveUpload } from "@/lib/uploads";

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
  const error = await withTransaction(async (db) => {
    const lock = await db.query<{ kind: string }>("SELECT kind FROM tournaments WHERE id = $1 FOR UPDATE", [tournamentId]);
    if (!lock.rows[0]) return "This tournament no longer exists.";
    if (lock.rows[0].kind !== "open") return "Auctions are only for open (player auction) tournaments.";
    const s = (await getAuctionState(tournamentId, db))!;
    const err = await fn(db, s, user.username);
    if (err) return err;
    await db.query("UPDATE tournaments SET auction_updated_at = clock_timestamp() WHERE id = $1", [tournamentId]);
  });
  if (error) return { error };
  refresh();
}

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
  if (min * base > purse) return { error: `A purse of ${points(purse)} can't buy ${min} players at the base price of ${points(base)}.` };

  const r = await inAuction(tournamentId, async (db, s) => {
    const over = s.teams.find((t) => t.spent > purse || t.squad > max);
    if (over) return `${over.name} has already bought ${over.squad} players for ${points(over.spent)}. Keep the purse and squad size above that.`;
    await db.query(
      `UPDATE tournaments SET auction_purse = $2, auction_base_price = $3, auction_increment = $4, auction_min_squad = $5, auction_max_squad = $6
       WHERE id = $1`,
      [tournamentId, purse, base, inc, min, max],
    );
  });
  return r ? { error: r.error } : { saved: true };
}

// Add a team (teamId = null) or rename one.
export async function saveAuctionTeam(tournamentId: string, teamId: string | null, _prev: AuctionFormState, fd: FormData): Promise<AuctionFormState> {
  const name = String(fd.get("name") ?? "").trim().replace(/\s+/g, " ").slice(0, AUCTION_LIMITS.teamName);
  const ownerName = String(fd.get("ownerName") ?? "").trim().slice(0, AUCTION_LIMITS.ownerName);
  const ownerPhone = String(fd.get("ownerPhone") ?? "").trim().slice(0, 20);
  if (name.length < 2) return { error: "Enter the team name." };
  if (ownerPhone && !isValidPhone(ownerPhone)) return { error: "Enter a valid 10-digit mobile number, or leave it blank." };
  if (teamId !== null && !isUuid(teamId)) return { error: "This team no longer exists." };
  const logo = await readUpload(fd.get("logo"), "Team logo", IMAGE_TYPES);
  if (logo.kind === "error") return { error: logo.error };
  const removeLogo = fd.get("removeLogo") === "on";

  const r = await inAuction(tournamentId, async (db, s) => {
    const clash = s.teams.find((t) => t.id !== teamId && t.name.toLowerCase() === name.toLowerCase());
    if (clash) return `There's already a team called ${clash.name}.`;
    const logoId = logo.kind === "file" ? await saveUpload(db, "team_logo", logo) : null;
    const phone = ownerPhone ? phoneKey(ownerPhone) : "";
    if (teamId) {
      const old = await db.query<{ logo_id: string | null }>("SELECT logo_id FROM auction_teams WHERE id = $1 AND tournament_id = $2 FOR UPDATE", [teamId, tournamentId]);
      if (!old.rows[0]) return "This team no longer exists.";
      const oldLogo = old.rows[0].logo_id;
      const newLogo = logoId ?? (removeLogo ? null : oldLogo);
      await db.query("UPDATE auction_teams SET name = $2, owner_name = $3, owner_phone = $4, logo_id = $5 WHERE id = $1", [teamId, name, ownerName, phone, newLogo]);
      if (oldLogo && oldLogo !== newLogo) await db.query("DELETE FROM uploads WHERE id = $1", [oldLogo]);
    } else {
      if (s.teams.length >= AUCTION_LIMITS.maxTeams) return `An auction can have at most ${AUCTION_LIMITS.maxTeams} teams.`;
      await db.query("INSERT INTO auction_teams (tournament_id, name, owner_name, owner_phone, logo_id) VALUES ($1, $2, $3, $4, $5)", [
        tournamentId, name, ownerName, phone, logoId,
      ]);
    }
  });
  return r ? { error: r.error } : { saved: true };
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
// `pool` "unsold" picks randomly from the players nobody bought, for a second round.
export async function putOnBlock(tournamentId: string, playerId: string | null, pool: "available" | "unsold" = "available"): Promise<AuctionResult> {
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
      const left = s.players.filter((p) => p.status === pool);
      if (!left.length) return pool === "unsold" ? "There are no unsold players." : "Every player has been auctioned.";
      player = left[Math.floor(Math.random() * left.length)];
    }
    await db.query("DELETE FROM auction_bids WHERE registration_id = $1", [player.id]);
    await db.query("UPDATE tournaments SET auction_player_id = $2 WHERE id = $1", [tournamentId, player.id]);
  });
}

// A team bids for the player on the block: the next step up, or a higher amount the auctioneer typed.
export async function placeBid(tournamentId: string, teamId: string, amount?: number): Promise<AuctionResult> {
  return inAuction(tournamentId, async (db, s, actor) => {
    if (!s.currentId) return "Put a player on the block first.";
    const team = s.teams.find((t) => t.id === teamId);
    if (!team) return "This team no longer exists.";
    if (s.bid?.teamId === teamId) return `${team.name} already has the highest bid.`;
    if (team.full) return `${team.name} already has ${s.settings.maxSquad} players, the most allowed.`;
    const bid = amount ?? s.nextBid;
    if (!Number.isInteger(bid) || bid < s.nextBid) return `The next bid must be at least ${points(s.nextBid)}.`;
    if (bid > team.maxBid) {
      return `${team.name} can bid at most ${points(team.maxBid)}: it has ${points(team.purseLeft)} left and must keep the base price for the rest of its squad.`;
    }
    await db.query("INSERT INTO auction_bids (tournament_id, registration_id, team_id, amount, actor) VALUES ($1, $2, $3, $4, $5)", [
      tournamentId, s.currentId, teamId, bid, actor,
    ]);
  });
}

// Takes back the latest bid on the player on the block (a mis-click).
export async function undoBid(tournamentId: string): Promise<AuctionResult> {
  return inAuction(tournamentId, async (db, s) => {
    if (!s.currentId || !s.bid) return "There's no bid to undo.";
    await db.query(
      "DELETE FROM auction_bids WHERE id = (SELECT id FROM auction_bids WHERE registration_id = $1 ORDER BY id DESC LIMIT 1)",
      [s.currentId],
    );
  });
}

// Hammer down: the player goes to the highest bidder.
export async function sellPlayer(tournamentId: string): Promise<AuctionResult> {
  return inAuction(tournamentId, async (db, s, actor) => {
    if (!s.currentId) return "There's no player on the block.";
    if (!s.bid) return "Nobody has bid. Mark the player unsold instead.";
    const team = s.teams.find((t) => t.id === s.bid!.teamId)!;
    const player = s.players.find((p) => p.id === s.currentId)!;
    await db.query(
      `UPDATE tournament_registrations SET auction_status = 'sold', auction_team_id = $2, sold_price = $3, sold_at = now() WHERE id = $1`,
      [s.currentId, team.id, s.bid.amount],
    );
    await db.query("UPDATE tournaments SET auction_player_id = NULL, auction_last_result_id = $2 WHERE id = $1", [tournamentId, s.currentId]);
    await writeAudit(db, {
      customerId: null, entity: "tournament", entityId: tournamentId, action: "updated",
      summary: `Auction (${s.tournamentName}): ${player.name} sold to ${team.name} for ${points(s.bid.amount)}`, actor,
    });
  });
}

// Nobody bought the player (or nobody bid). They can come back in a later round.
export async function unsoldPlayer(tournamentId: string): Promise<AuctionResult> {
  return inAuction(tournamentId, async (db, s) => {
    if (!s.currentId) return "There's no player on the block.";
    await db.query(
      `UPDATE tournament_registrations SET auction_status = 'unsold', auction_team_id = NULL, sold_price = NULL, sold_at = now() WHERE id = $1`,
      [s.currentId],
    );
    await db.query("DELETE FROM auction_bids WHERE registration_id = $1", [s.currentId]);
    await db.query("UPDATE tournaments SET auction_player_id = NULL, auction_last_result_id = $2 WHERE id = $1", [tournamentId, s.currentId]);
  });
}

// Takes the player off the block without a result (put up by mistake).
export async function withdrawPlayer(tournamentId: string): Promise<AuctionResult> {
  return inAuction(tournamentId, async (db, s) => {
    if (!s.currentId) return "There's no player on the block.";
    await db.query("DELETE FROM auction_bids WHERE registration_id = $1", [s.currentId]);
    await db.query("UPDATE tournaments SET auction_player_id = NULL WHERE id = $1", [tournamentId]);
  });
}

// Undo a sale or an unsold call: the player goes back to "not auctioned yet" and the team gets the points back.
export async function undoResult(tournamentId: string, playerId: string): Promise<AuctionResult> {
  return inAuction(tournamentId, async (db, s, actor) => {
    const player = s.players.find((p) => p.id === playerId);
    if (!player || player.status === "available") return "This player hasn't been auctioned.";
    const team = s.teams.find((t) => t.id === player.teamId);
    await db.query(
      `UPDATE tournament_registrations SET auction_status = 'available', auction_team_id = NULL, sold_price = NULL, sold_at = NULL WHERE id = $1`,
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
        `UPDATE tournament_registrations SET auction_status = 'unsold', auction_team_id = NULL, sold_price = NULL, sold_at = now() WHERE id = $1`,
        [playerId],
      );
    } else {
      const team = s.teams.find((t) => t.id === change.teamId);
      if (!team) return "Choose the team that bought the player.";
      const price = change.price;
      if (!Number.isInteger(price) || price! < 1 || price! > AUCTION_LIMITS.maxPoints) return "Enter the price in points.";
      // The team's figures without this player, if they're already in it.
      const same = player.status === "sold" && player.teamId === team.id;
      const spent = team.spent - (same ? player.price ?? 0 : 0);
      const squad = team.squad - (same ? 1 : 0);
      if (squad >= s.settings.maxSquad) return `${team.name} already has ${s.settings.maxSquad} players, the most allowed.`;
      const slotsAfter = Math.max(0, s.settings.minSquad - (squad + 1));
      const max = s.settings.purse - spent - slotsAfter * s.settings.basePrice;
      if (price! > max) return `${team.name} can pay at most ${points(Math.max(0, max))} for this player.`;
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
