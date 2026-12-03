"use server";

import { isValidPhone, phoneKey } from "@/app/bill/phone";
import { withTransaction } from "@/lib/db";
import { isUuid } from "@/lib/documents";
import {
  AADHAAR_TYPES, BATTING_STYLES, BOWLING_STYLES, IMAGE_TYPES, JERSEY_SIZES, LIMITS, MAX_AGE, MIN_AGE, PAYMENT_PROOF_TYPES, PLAYER_ROLES, PROFILE_LIMITS,
  ageOn,
} from "@/lib/tournament-options";
import { readUpload, saveUpload } from "@/lib/uploads";

export type RegisterState =
  | { ok: true; name: string; tournament: string }
  | { ok: false; error: string; values: Record<string, string> }
  | undefined;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PAYMENT_REF_RE = /^[A-Za-z0-9-]{6,40}$/;

// A player registers for a tournament from its public page. Staff check the payment and
// documents at /manage/tournaments/<id>.
export async function registerPlayer(tournamentId: string, _prev: RegisterState, formData: FormData): Promise<RegisterState> {
  const get = (k: string, max: number) => String(formData.get(k) ?? "").trim().slice(0, max);
  const values = {
    playerName: get("playerName", LIMITS.playerName),
    phone: get("phone", 20),
    email: get("email", LIMITS.email),
    paymentRef: get("paymentRef", LIMITS.paymentRef).replace(/\s+/g, ""),
    playerRole: get("playerRole", 40),
    battingStyle: get("battingStyle", 40),
    bowlingStyle: get("bowlingStyle", 40),
    dateOfBirth: get("dateOfBirth", 10),
    city: get("city", PROFILE_LIMITS.city),
    jerseySize: get("jerseySize", 10),
    jerseyName: get("jerseyName", PROFILE_LIMITS.jerseyName).toUpperCase(),
    jerseyNumber: get("jerseyNumber", 3),
    previousTeam: get("previousTeam", PROFILE_LIMITS.previousTeam),
    achievements: get("achievements", PROFILE_LIMITS.achievements),
  };
  const fail = (error: string): RegisterState => ({ ok: false, error, values });

  // Hidden "website" field: people never see it, bots fill it in. Pretend it worked.
  if (String(formData.get("website") ?? "") !== "") return { ok: true, name: values.playerName, tournament: "" };

  if (!isUuid(tournamentId)) return fail("This tournament no longer exists.");
  if (values.playerName.length < 2) return fail("Please enter the player's name.");
  if (!isValidPhone(values.phone)) return fail("Please enter a valid 10-digit mobile number.");
  if (!EMAIL_RE.test(values.email)) return fail("Please enter a valid email address.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(values.dateOfBirth)) return fail("Please enter the player's date of birth.");
  if (!values.city) return fail("Please enter the player's city or area.");
  if (!(PLAYER_ROLES as readonly string[]).includes(values.playerRole)) return fail("Please choose the player type (batsman, bowler, all-rounder or wicket-keeper).");
  if (!(BATTING_STYLES as readonly string[]).includes(values.battingStyle)) return fail("Please choose the batting style.");
  if (!(BOWLING_STYLES as readonly string[]).includes(values.bowlingStyle)) return fail("Please choose the bowling style (or Does not bowl).");
  // Jersey questions are only asked when the tournament gives jerseys; checked again once the tournament is loaded.
  const jerseyGiven = values.jerseySize !== "" || values.jerseyName !== "" || values.jerseyNumber !== "";
  if (jerseyGiven) {
    if (!JERSEY_SIZES.includes(values.jerseySize)) return fail("Please choose a jersey size.");
    if (values.jerseyName && !/^[A-Z .'-]+$/.test(values.jerseyName)) return fail("The name on the jersey can only have letters, spaces and dots.");
    if (values.jerseyNumber && !/^\d{1,3}$/.test(values.jerseyNumber)) return fail("The jersey number must be 0 to 999.");
  }

  const paymentProof = await readUpload(formData.get("paymentProof"), "Payment screenshot", PAYMENT_PROOF_TYPES);
  if (paymentProof.kind === "error") return fail(paymentProof.error);
  const aadhaar = await readUpload(formData.get("aadhaar"), "Aadhaar card", AADHAAR_TYPES);
  if (aadhaar.kind === "error") return fail(aadhaar.error);
  if (aadhaar.kind === "empty") return fail("Please upload the player's Aadhaar card.");
  const photo = await readUpload(formData.get("photo"), "Player photo", IMAGE_TYPES);
  if (photo.kind === "error") return fail(photo.error);
  if (photo.kind === "empty") return fail("Please upload a photo of the player.");
  if (formData.get("consent") !== "on") return fail("Please confirm the details are correct and agree to the terms.");

  try {
    return await withTransaction(async (db) => {
      const { rows } = await db.query<{ name: string; entry_fee: string; can_register: boolean; starts_on: string; jersey_enabled: boolean }>(
        `SELECT name, entry_fee, jersey_enabled, to_char(starts_on, 'YYYY-MM-DD') AS starts_on,
                (registration_open AND published AND coalesce(register_by, starts_on) >= (now() AT TIME ZONE 'Asia/Kolkata')::date) AS can_register
         FROM tournaments WHERE id = $1 FOR SHARE`,
        [tournamentId],
      );
      const t = rows[0];
      if (!t) return fail("This tournament no longer exists.");
      if (!t.can_register) return fail("Registrations for this tournament are closed.");
      const age = ageOn(values.dateOfBirth, t.starts_on);
      if (!(age >= MIN_AGE && age <= MAX_AGE)) return fail("Please check the date of birth.");
      const paid = Number(t.entry_fee) > 0;
      if (paid && !PAYMENT_REF_RE.test(values.paymentRef)) {
        return fail("Enter the UPI transaction ID (UTR) from your payment: 6 or more letters and numbers.");
      }
      if (paid && paymentProof.kind !== "file") return fail("Please upload the screenshot of your UPI payment.");
      if (t.jersey_enabled && !jerseyGiven) return fail("Please choose a jersey size.");
      if (!t.jersey_enabled) {
        values.jerseySize = "";
        values.jerseyName = "";
        values.jerseyNumber = "";
      }

      const phone = phoneKey(values.phone);
      const dup = await db.query("SELECT 1 FROM tournament_registrations WHERE tournament_id = $1 AND phone = $2", [tournamentId, phone]);
      if (dup.rows[0]) return fail("This mobile number is already registered for this tournament. Call us if you need to change the details.");

      const aadhaarId = await saveUpload(db, "aadhaar", aadhaar);
      const photoId = await saveUpload(db, "player_photo", photo);
      const proofId = paid && paymentProof.kind === "file" ? await saveUpload(db, "payment_proof", paymentProof) : null;
      await db.query(
        `INSERT INTO tournament_registrations (tournament_id, player_name, phone, email, aadhaar_id, photo_id, payment_ref, payment_proof_id,
           player_role, batting_style, bowling_style, date_of_birth, city, jersey_size, jersey_name, jersey_number, previous_team, achievements)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)`,
        [
          tournamentId, values.playerName, phone, values.email, aadhaarId, photoId, paid ? values.paymentRef : "", proofId,
          values.playerRole, values.battingStyle, values.bowlingStyle, values.dateOfBirth, values.city,
          values.jerseySize, values.jerseyName, values.jerseyNumber, values.previousTeam, values.achievements,
        ],
      );
      return { ok: true as const, name: values.playerName, tournament: t.name };
    });
  } catch (err) {
    // Two submissions at the same moment: the unique index catches the second one.
    if ((err as { code?: string }).code === "23505") {
      return fail("This mobile number is already registered for this tournament.");
    }
    console.error("tournament registration failed", err);
    return fail("Sorry, something went wrong. Please try again, or call us.");
  }
}
