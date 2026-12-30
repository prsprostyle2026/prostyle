"use server";

import { refresh } from "next/cache";
import { isValidPhone, phoneKey } from "@/app/bill/phone";
import { diff, writeAudit } from "@/lib/audit";
import { requireAnyUser } from "@/lib/auth";
import { withTransaction, type PoolClient } from "@/lib/db";
import { isUuid } from "@/lib/documents";
import {
  AADHAAR_TYPES, BATTING_STYLES, BOWLING_STYLES, EMAIL_RE, IMAGE_TYPES, JERSEY_SIZES, LIMITS, PAYMENT_PROOF_TYPES, PAYMENT_REF_RE,
  PLAYER_ROLES, PROFILE_LIMITS, TEAM_LIMITS,
} from "@/lib/tournament-options";
import { mayManageTournament } from "@/lib/tournament-users";
import { readUpload, saveUpload, type CheckedFile, type UploadKind } from "@/lib/uploads";

export type EditState = { error?: string; saved?: boolean } | undefined;

// Staff correct any registration; a tournament login only those of the tournaments it was given.
// Fields the form doesn't show keep what's stored. The confirm/reject status isn't touched.

const PLAYER_LABELS = {
  playerName: "Name", phone: "Mobile", email: "Email", paymentRef: "UTR", playerRole: "Player type", battingStyle: "Batting style",
  bowlingStyle: "Bowling style", city: "City", previousTeam: "Previous team", achievements: "Achievements", jerseySize: "Jersey size",
  jerseyName: "Name on jersey", jerseyNumber: "Jersey number", employeeId: "Employee ID",
} as const;
type PlayerField = keyof typeof PLAYER_LABELS;

const PLAYER_MAX: Record<PlayerField, number> = {
  playerName: LIMITS.playerName, phone: 20, email: LIMITS.email, paymentRef: LIMITS.paymentRef, playerRole: 40, battingStyle: 40,
  bowlingStyle: 40, city: PROFILE_LIMITS.city, previousTeam: PROFILE_LIMITS.previousTeam, achievements: PROFILE_LIMITS.achievements,
  jerseySize: 10, jerseyName: PROFILE_LIMITS.jerseyName, jerseyNumber: PROFILE_LIMITS.jerseyNumber, employeeId: TEAM_LIMITS.employeeId,
};

type PlayerRow = Record<PlayerField, string> & {
  teamId: string | null; isCaptain: boolean; aadhaarId: string | null; photoId: string; paymentProofId: string | null; companyIdCardId: string | null;
};

export async function updateRegistration(registrationId: string, _prev: EditState, formData: FormData): Promise<EditState> {
  const user = await requireAnyUser();
  const gone = "This registration no longer exists.";
  if (!isUuid(registrationId)) return { error: gone };

  const files = await readFiles(formData, [
    { field: "photo", label: "Player photo", kind: "player_photo", types: IMAGE_TYPES },
    { field: "aadhaar", label: "Aadhaar card", kind: "aadhaar", types: AADHAAR_TYPES },
    { field: "paymentProof", label: "Payment screenshot", kind: "payment_proof", types: PAYMENT_PROOF_TYPES },
    { field: "idCard", label: "Company ID card", kind: "company_id_card", types: AADHAAR_TYPES },
  ]);
  if (typeof files === "string") return { error: files };

  return save(async (db) => {
    const t = await lockTournament(db, "tournament_registrations", registrationId);
    if (!t || !(await mayManageTournament(db, user, t.id))) return gone;
    const before = (
      await db.query<PlayerRow>(
        `SELECT player_name AS "playerName", phone, email, payment_ref AS "paymentRef", player_role AS "playerRole",
                batting_style AS "battingStyle", bowling_style AS "bowlingStyle", city, previous_team AS "previousTeam", achievements,
                jersey_size AS "jerseySize", jersey_name AS "jerseyName", jersey_number AS "jerseyNumber", employee_id AS "employeeId",
                team_id AS "teamId", is_captain AS "isCaptain", aadhaar_id AS "aadhaarId", photo_id AS "photoId",
                payment_proof_id AS "paymentProofId", company_id_card_id AS "companyIdCardId"
         FROM tournament_registrations WHERE id = $1 FOR UPDATE`,
        [registrationId],
      )
    ).rows[0];
    if (!before) return gone;

    const v = readFields(formData, PLAYER_MAX, before);
    v.jerseyName = v.jerseyName.toUpperCase();
    v.paymentRef = v.paymentRef.replace(/\s+/g, "");
    const changed = (k: PlayerField) => v[k] !== before[k];

    if (v.playerName.length < 2) return "Enter the player's name.";
    // Icon players added at the auction without registering have no mobile number, and can stay that way.
    if (v.phone || before.phone) {
      if (!isValidPhone(v.phone)) return "Enter a valid 10-digit mobile number.";
      v.phone = phoneKey(v.phone);
    }
    if (changed("email") && v.email && !EMAIL_RE.test(v.email)) return "Enter a valid email address, or leave it blank.";
    if (changed("paymentRef") && v.paymentRef && !PAYMENT_REF_RE.test(v.paymentRef)) {
      return "The UPI transaction ID (UTR) should be 6 or more letters and numbers, or leave it blank.";
    }
    // Older registrations may lack some of these, so only a change is checked: a value can't be cleared or made up.
    const oneOf = (k: PlayerField, list: readonly string[]) => !changed(k) || list.includes(v[k]);
    if (!oneOf("playerRole", PLAYER_ROLES)) return "Choose the player type.";
    if (!oneOf("battingStyle", BATTING_STYLES)) return "Choose the batting style.";
    if (!oneOf("bowlingStyle", BOWLING_STYLES)) return "Choose the bowling style (or Does not bowl).";
    if (!oneOf("jerseySize", JERSEY_SIZES)) return "Choose a jersey size.";
    if (changed("city") && !v.city) return "Enter the player's city or area.";
    if (changed("employeeId") && !v.employeeId) return "Enter the employee ID.";
    if (changed("jerseyName") && v.jerseyName && !/^[A-Z .'-]+$/.test(v.jerseyName)) return "The name on the jersey can only have letters, spaces and dots.";
    if (changed("phone")) {
      const dup = await db.query<{ name: string }>(
        "SELECT player_name AS name FROM tournament_registrations WHERE tournament_id = $1 AND phone = $2 AND id <> $3",
        [t.id, v.phone, registrationId],
      );
      if (dup.rows[0]) return `${dup.rows[0].name} is already registered for this tournament with this mobile number.`;
    }

    // Company ID cards and captains belong to team players; a team's payment is stored on the team.
    if (before.teamId) delete files.paymentProof;
    else delete files.idCard;
    const makeCaptain = !!before.teamId && !before.isCaptain && formData.get("isCaptain") === "on";

    const changes = diff<Record<string, unknown>>(before, { ...before, ...v }, PLAYER_LABELS) ?? {};
    const photoId = await storeFile(db, files.photo, changes);
    const aadhaarId = await storeFile(db, files.aadhaar, changes);
    const proofId = await storeFile(db, files.paymentProof, changes);
    const idCardId = await storeFile(db, files.idCard, changes);
    if (makeCaptain) {
      const old = await db.query<{ name: string }>(
        "UPDATE tournament_registrations SET is_captain = false WHERE team_id = $1 AND is_captain RETURNING player_name AS name",
        [before.teamId],
      );
      changes["Team captain"] = { from: old.rows[0]?.name ?? "", to: v.playerName };
    }
    if (!Object.keys(changes).length) return null;

    await db.query(
      `UPDATE tournament_registrations SET player_name = $2, phone = $3, email = $4, payment_ref = $5, player_role = $6, batting_style = $7,
              bowling_style = $8, city = $9, previous_team = $10, achievements = $11, jersey_size = $12, jersey_name = $13, jersey_number = $14,
              employee_id = $15, is_captain = is_captain OR $16, photo_id = coalesce($17, photo_id), aadhaar_id = coalesce($18, aadhaar_id),
              payment_proof_id = coalesce($19, payment_proof_id), company_id_card_id = coalesce($20, company_id_card_id)
       WHERE id = $1`,
      [
        registrationId, v.playerName, v.phone, v.email, v.paymentRef, v.playerRole, v.battingStyle, v.bowlingStyle, v.city, v.previousTeam,
        v.achievements, v.jerseySize, v.jerseyName, v.jerseyNumber, v.employeeId, makeCaptain, photoId, aadhaarId, proofId, idCardId,
      ],
    );
    await deleteReplaced(db, [
      photoId && before.photoId, aadhaarId && before.aadhaarId, proofId && before.paymentProofId, idCardId && before.companyIdCardId,
    ]);
    // The auction's big screen reloads when this changes, so it shows the corrected details.
    if (!before.teamId) await db.query("UPDATE tournaments SET auction_updated_at = clock_timestamp() WHERE id = $1", [t.id]);
    await writeAudit(db, {
      customerId: null, entity: "registration", entityId: registrationId, action: "updated",
      summary: `${v.playerName} (${t.name}): details updated`, changes, actor: user.username,
    });
    return null;
  }, "Another player is already registered for this tournament with this mobile number.");
}

const TEAM_LABELS = {
  companyName: "Company", teamName: "Team name", contactName: "Contact person", contactPhone: "Contact mobile", contactEmail: "Contact email", paymentRef: "UTR",
} as const;
type TeamFieldName = keyof typeof TEAM_LABELS;
const TEAM_MAX: Record<TeamFieldName, number> = {
  companyName: TEAM_LIMITS.companyName, teamName: TEAM_LIMITS.teamName, contactName: TEAM_LIMITS.contactName, contactPhone: 20,
  contactEmail: LIMITS.email, paymentRef: LIMITS.paymentRef,
};

// Corporate tournaments: the company, contact person and payment of a team.
export async function updateTeam(teamId: string, _prev: EditState, formData: FormData): Promise<EditState> {
  const user = await requireAnyUser();
  const gone = "This team no longer exists.";
  if (!isUuid(teamId)) return { error: gone };
  const files = await readFiles(formData, [{ field: "paymentProof", label: "Payment screenshot", kind: "payment_proof", types: PAYMENT_PROOF_TYPES }]);
  if (typeof files === "string") return { error: files };

  const taken = "This company already has a team with this name.";
  return save(async (db) => {
    const t = await lockTournament(db, "tournament_teams", teamId);
    if (!t || !(await mayManageTournament(db, user, t.id))) return gone;
    const before = (
      await db.query<Record<TeamFieldName, string> & { paymentProofId: string | null }>(
        `SELECT company_name AS "companyName", team_name AS "teamName", contact_name AS "contactName", contact_phone AS "contactPhone",
                contact_email AS "contactEmail", payment_ref AS "paymentRef", payment_proof_id AS "paymentProofId"
         FROM tournament_teams WHERE id = $1 FOR UPDATE`,
        [teamId],
      )
    ).rows[0];
    if (!before) return gone;

    const v = readFields(formData, TEAM_MAX, before);
    v.paymentRef = v.paymentRef.replace(/\s+/g, "");
    if (v.companyName.length < 2) return "Enter the company name.";
    if (v.teamName.length < 2) return "Enter the team name.";
    if (v.contactName.length < 2) return "Enter the name of the team's contact person.";
    if (!isValidPhone(v.contactPhone)) return "Enter a valid 10-digit mobile number for the contact person.";
    v.contactPhone = phoneKey(v.contactPhone);
    if (v.contactEmail !== before.contactEmail && v.contactEmail && !EMAIL_RE.test(v.contactEmail)) return "Enter a valid email address, or leave it blank.";
    if (v.paymentRef !== before.paymentRef && v.paymentRef && !PAYMENT_REF_RE.test(v.paymentRef)) {
      return "The UPI transaction ID (UTR) should be 6 or more letters and numbers, or leave it blank.";
    }
    const dup = await db.query(
      "SELECT 1 FROM tournament_teams WHERE tournament_id = $1 AND lower(company_name) = lower($2) AND lower(team_name) = lower($3) AND id <> $4",
      [t.id, v.companyName, v.teamName, teamId],
    );
    if (dup.rows[0]) return taken;

    const changes = diff<Record<string, unknown>>(before, { ...before, ...v }, TEAM_LABELS) ?? {};
    const proofId = await storeFile(db, files.paymentProof, changes);
    if (!Object.keys(changes).length) return null;
    await db.query(
      `UPDATE tournament_teams SET company_name = $2, team_name = $3, contact_name = $4, contact_phone = $5, contact_email = $6,
              payment_ref = $7, payment_proof_id = coalesce($8, payment_proof_id)
       WHERE id = $1`,
      [teamId, v.companyName, v.teamName, v.contactName, v.contactPhone, v.contactEmail, v.paymentRef, proofId],
    );
    await deleteReplaced(db, [proofId && before.paymentProofId]);
    await writeAudit(db, {
      customerId: null, entity: "registration", entityId: teamId, action: "updated",
      summary: `Team ${v.teamName} (${v.companyName}, ${t.name}): details updated`, changes, actor: user.username,
    });
    return null;
  }, taken);
}

// ---- Shared helpers (not exported, so they can't be called from the browser) ----

// Runs the change in a transaction. `work` returns an error message, before it writes anything, or null.
async function save(work: (db: PoolClient) => Promise<string | null>, duplicate: string): Promise<EditState> {
  let error: string | null;
  try {
    error = await withTransaction(work);
  } catch (err) {
    if ((err as { code?: string }).code === "23505") return { error: duplicate };
    console.error("registration edit failed", err);
    return { error: "Could not save. Please try again." };
  }
  if (error) return { error };
  refresh();
  return { saved: true };
}

// The tournament is locked before its players, the same order as registering and the auction.
async function lockTournament(db: PoolClient, table: "tournament_registrations" | "tournament_teams", id: string) {
  const { rows } = await db.query<{ id: string; name: string }>(
    `SELECT id, name FROM tournaments WHERE id = (SELECT tournament_id FROM ${table} WHERE id = $1) FOR UPDATE`,
    [id],
  );
  return rows[0];
}

// The submitted text fields; one the form didn't send keeps its stored value.
function readFields<K extends string>(formData: FormData, max: Record<K, number>, before: Record<K, string>): Record<K, string> {
  const out = {} as Record<K, string>;
  for (const k of Object.keys(max) as K[]) {
    // Browsers send line breaks as \r\n; compare and store them as \n.
    out[k] = formData.has(k) ? String(formData.get(k)).replace(/\r\n/g, "\n").trim().slice(0, max[k]) : before[k];
  }
  return out;
}

type NewFile = CheckedFile & { upload: UploadKind; label: string };

// New documents that were chosen, by field name, or an error message.
async function readFiles(formData: FormData, wanted: { field: string; label: string; kind: UploadKind; types: readonly string[] }[]) {
  const out: Record<string, NewFile | undefined> = {};
  for (const w of wanted) {
    const f = await readUpload(formData.get(w.field), w.label, w.types);
    if (f.kind === "error") return f.error;
    if (f.kind === "file") out[w.field] = { bytes: f.bytes, type: f.type, name: f.name, upload: w.kind, label: w.label };
  }
  return out;
}

async function storeFile(db: PoolClient, f: NewFile | undefined, changes: Record<string, { from: unknown; to: unknown }>) {
  if (!f) return null;
  changes[f.label] = { from: "old file", to: "new file" };
  return saveUpload(db, f.upload, f);
}

// Replaced documents are private (Aadhaar cards, photos), so they aren't kept.
async function deleteReplaced(db: PoolClient, ids: (string | null)[]) {
  const old = ids.filter(Boolean);
  if (old.length) await db.query("DELETE FROM uploads WHERE id = ANY($1)", [old]);
}
