import "server-only";
import type { SessionUser } from "./auth";
import { query, type PoolClient } from "./db";
import { isUuid } from "./documents";

// Tournament users are rows in staff_users with role = 'tournament'. Staff give them access to
// one or more tournaments (tournament_user_access); they see only those tournaments' registrations.

export type TournamentLogin = { username: string; active: boolean; tournaments: number; grantedBy: string; grantedAt: string };

// Logins that can see this tournament, for the staff tournament page.
export async function getTournamentLogins(tournamentId: string): Promise<TournamentLogin[]> {
  if (!isUuid(tournamentId)) return [];
  const { rows } = await query<TournamentLogin>(
    `SELECT u.username, u.active, a.granted_by AS "grantedBy",
            to_char(a.granted_at AT TIME ZONE 'Asia/Kolkata', 'DD Mon YYYY') AS "grantedAt",
            (SELECT count(*)::int FROM tournament_user_access x WHERE x.user_id = u.id) AS tournaments
     FROM tournament_user_access a JOIN staff_users u ON u.id = a.user_id
     WHERE a.tournament_id = $1 AND u.role = 'tournament'
     ORDER BY u.username`,
    [tournamentId],
  );
  return rows;
}

// Ids of the tournaments this tournament user may see.
export async function getAllowedTournamentIds(userId: string): Promise<string[]> {
  const { rows } = await query<{ tournament_id: string }>("SELECT tournament_id FROM tournament_user_access WHERE user_id = $1", [userId]);
  return rows.map((r) => r.tournament_id);
}

export async function canSeeTournament(userId: string, tournamentId: string): Promise<boolean> {
  if (!isUuid(tournamentId)) return false;
  const { rows } = await query("SELECT 1 FROM tournament_user_access WHERE user_id = $1 AND tournament_id = $2", [userId, tournamentId]);
  return rows.length > 0;
}

// Staff may check and correct any tournament's registrations; a tournament login only those of the
// tournaments it was given. Runs in the transaction that makes the change.
export async function mayManageTournament(db: PoolClient, user: SessionUser, tournamentId: string): Promise<boolean> {
  if (user.role === "staff") return true;
  const { rows } = await db.query("SELECT 1 FROM tournament_user_access WHERE user_id = $1 AND tournament_id = $2", [user.id, tournamentId]);
  return rows.length > 0;
}

// Whether this file is a document (Aadhaar, company ID card, photo, payment screenshot) of a
// registration or corporate team in a tournament the user may see.
export async function canSeeRegistrationFile(userId: string, fileId: string): Promise<boolean> {
  const { rows } = await query(
    `SELECT 1 FROM tournament_registrations r
     JOIN tournament_user_access a ON a.tournament_id = r.tournament_id AND a.user_id = $1
     WHERE $2 IN (r.aadhaar_id, r.photo_id, r.payment_proof_id, r.company_id_card_id)
     UNION ALL
     SELECT 1 FROM tournament_teams tm
     JOIN tournament_user_access a ON a.tournament_id = tm.tournament_id AND a.user_id = $1
     WHERE tm.payment_proof_id = $2
     LIMIT 1`,
    [userId, fileId],
  );
  return rows.length > 0;
}
