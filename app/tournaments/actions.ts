"use server";

import { isValidPhone, phoneKey } from "@/app/bill/phone";
import { withTransaction } from "@/lib/db";
import { isUuid } from "@/lib/documents";
import {
  AADHAAR_TYPES, BATTING_STYLES, BOWLING_STYLES, IMAGE_TYPES, JERSEY_SIZES, LIMITS, PAYMENT_PROOF_TYPES, PLAYER_ROLES, PROFILE_LIMITS,
  TEAM_LIMITS, TEAM_SIZE, startSql, teamField,
} from "@/lib/tournament-options";
import { type CheckedFile, readUpload, saveUpload } from "@/lib/uploads";

export type RegisterState =
  | { ok: true; name: string; tournament: string; regNo?: number }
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
  if (values.email && !EMAIL_RE.test(values.email)) return fail("Please enter a valid email address, or leave it blank.");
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
      // FOR UPDATE: registrations for one tournament go one at a time, so each gets the next number.
      const { rows } = await db.query<{ name: string; entry_fee: string; can_register: boolean; jersey_enabled: boolean; kind: string }>(
        `SELECT name, entry_fee, jersey_enabled, kind,
                (registration_open AND published AND coalesce(register_by, ${startSql("tournaments")}) >= (now() AT TIME ZONE 'Asia/Kolkata')::date) AS can_register
         FROM tournaments WHERE id = $1 FOR UPDATE`,
        [tournamentId],
      );
      const t = rows[0];
      if (!t) return fail("This tournament no longer exists.");
      if (!t.can_register) return fail("Registrations for this tournament are closed.");
      if (t.kind !== "open") return fail("This is a corporate tournament: register your company's team instead. Reload the page.");
      const paid = Number(t.entry_fee) > 0;
      if (paid && values.paymentRef && !PAYMENT_REF_RE.test(values.paymentRef)) {
        return fail("The UPI transaction ID (UTR) should be 6 or more letters and numbers, or leave it blank.");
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
      const inserted = await db.query<{ reg_no: number }>(
        `INSERT INTO tournament_registrations (tournament_id, player_name, phone, email, aadhaar_id, photo_id, payment_ref, payment_proof_id,
           player_role, batting_style, bowling_style, city, jersey_size, jersey_name, jersey_number, previous_team, achievements, reg_no)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17,
                 (SELECT coalesce(max(reg_no), 0) + 1 FROM tournament_registrations WHERE tournament_id = $1))
         RETURNING reg_no`,
        [
          tournamentId, values.playerName, phone, values.email, aadhaarId, photoId, paid ? values.paymentRef : "", proofId,
          values.playerRole, values.battingStyle, values.bowlingStyle, values.city,
          values.jerseySize, values.jerseyName, values.jerseyNumber, values.previousTeam, values.achievements,
        ],
      );
      return { ok: true as const, name: values.playerName, tournament: t.name, regNo: inserted.rows[0].reg_no };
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

export type TeamRegisterState =
  | { ok: true; team: string; players: number; tournament: string }
  | { ok: false; error: string; values: Record<string, string> }
  | undefined;

type TeamPlayer = {
  name: string; phone: string; employeeId: string; role: string; batting: string; bowling: string;
  jerseySize: string; jerseyName: string; jerseyNumber: string;
};

// A company registers its team for a corporate tournament: team details, one payment for the
// team, and every player's details and documents (Aadhaar, company ID card, photo).
export async function registerTeam(tournamentId: string, _prev: TeamRegisterState, formData: FormData): Promise<TeamRegisterState> {
  const get = (k: string, max: number) => String(formData.get(k) ?? "").trim().slice(0, max);
  const count = Math.min(Math.max(Math.floor(Number(get("players", 3))) || 0, 0), TEAM_SIZE.max);
  const values: Record<string, string> = {
    companyName: get("companyName", TEAM_LIMITS.companyName),
    teamName: get("teamName", TEAM_LIMITS.teamName),
    contactName: get("contactName", TEAM_LIMITS.contactName),
    contactPhone: get("contactPhone", 20),
    contactEmail: get("contactEmail", LIMITS.email),
    paymentRef: get("paymentRef", LIMITS.paymentRef).replace(/\s+/g, ""),
    captain: get("captain", 3),
    players: String(count),
  };
  const players: TeamPlayer[] = [];
  for (let i = 0; i < count; i++) {
    const p: TeamPlayer = {
      name: get(teamField(i, "name"), LIMITS.playerName),
      phone: get(teamField(i, "phone"), 20),
      employeeId: get(teamField(i, "employeeId"), TEAM_LIMITS.employeeId),
      role: get(teamField(i, "role"), 40),
      batting: get(teamField(i, "batting"), 40),
      bowling: get(teamField(i, "bowling"), 40),
      jerseySize: get(teamField(i, "jerseySize"), 10),
      jerseyName: get(teamField(i, "jerseyName"), PROFILE_LIMITS.jerseyName).toUpperCase(),
      jerseyNumber: get(teamField(i, "jerseyNumber"), 3),
    };
    players.push(p);
    for (const [k, v] of Object.entries(p)) values[teamField(i, k)] = v;
  }
  const fail = (error: string): TeamRegisterState => ({ ok: false, error, values });

  // Hidden "website" field: people never see it, bots fill it in. Pretend it worked.
  if (String(formData.get("website") ?? "") !== "") return { ok: true, team: values.teamName, players: count, tournament: "" };

  if (!isUuid(tournamentId)) return fail("This tournament no longer exists.");
  if (values.companyName.length < 2) return fail("Please enter the company name.");
  if (values.teamName.length < 2) return fail("Please enter the team name.");
  if (values.contactName.length < 2) return fail("Please enter the name of the team's contact person.");
  if (!isValidPhone(values.contactPhone)) return fail("Please enter a valid 10-digit mobile number for the contact person.");
  if (values.contactEmail && !EMAIL_RE.test(values.contactEmail)) return fail("Please enter a valid email address, or leave it blank.");
  if (count === 0) return fail("Add the team's players.");
  const captain = values.captain === "" ? -1 : Number(values.captain);
  if (!(Number.isInteger(captain) && captain >= 0 && captain < count)) return fail("Choose the team captain.");

  const seenPhones = new Map<string, number>();
  const seenNumbers = new Map<string, number>();
  for (const [i, p] of players.entries()) {
    const n = `Player ${i + 1}`;
    if (p.name.length < 2) return fail(`${n}: please enter the player's name.`);
    const who = `${n} (${p.name})`;
    if (!isValidPhone(p.phone)) return fail(`${who}: please enter a valid 10-digit mobile number.`);
    const key = phoneKey(p.phone);
    if (seenPhones.has(key)) return fail(`${who} has the same mobile number as player ${seenPhones.get(key)! + 1}. Each player needs their own number.`);
    seenPhones.set(key, i);
    if (!p.employeeId) return fail(`${who}: please enter the employee ID.`);
    if (!(PLAYER_ROLES as readonly string[]).includes(p.role)) return fail(`${who}: please choose the player type.`);
    if (!(BATTING_STYLES as readonly string[]).includes(p.batting)) return fail(`${who}: please choose the batting style.`);
    if (!(BOWLING_STYLES as readonly string[]).includes(p.bowling)) return fail(`${who}: please choose the bowling style (or Does not bowl).`);
    if (p.jerseySize && !JERSEY_SIZES.includes(p.jerseySize)) return fail(`${who}: please choose a jersey size.`);
    if (p.jerseyName && !/^[A-Z .'-]+$/.test(p.jerseyName)) return fail(`${who}: the name on the jersey can only have letters, spaces and dots.`);
    if (p.jerseyNumber) {
      if (!/^\d{1,3}$/.test(p.jerseyNumber)) return fail(`${who}: the jersey number must be 0 to 999.`);
      const num = String(Number(p.jerseyNumber));
      if (seenNumbers.has(num)) return fail(`${who} has the same jersey number as player ${seenNumbers.get(num)! + 1}.`);
      seenNumbers.set(num, i);
    }
  }

  const paymentProof = await readUpload(formData.get("paymentProof"), "Payment screenshot", PAYMENT_PROOF_TYPES);
  if (paymentProof.kind === "error") return fail(paymentProof.error);
  const files: { aadhaar: CheckedFile; idCard: CheckedFile; photo: CheckedFile }[] = [];
  for (const [i, p] of players.entries()) {
    const who = `Player ${i + 1} (${p.name})`;
    const aadhaar = await readUpload(formData.get(teamField(i, "aadhaar")), `${who}: Aadhaar card`, AADHAAR_TYPES);
    if (aadhaar.kind === "error") return fail(aadhaar.error);
    if (aadhaar.kind === "empty") return fail(`${who}: please upload the Aadhaar card.`);
    const idCard = await readUpload(formData.get(teamField(i, "idCard")), `${who}: company ID card`, AADHAAR_TYPES);
    if (idCard.kind === "error") return fail(idCard.error);
    if (idCard.kind === "empty") return fail(`${who}: please upload the company ID card.`);
    const photo = await readUpload(formData.get(teamField(i, "photo")), `${who}: photo`, IMAGE_TYPES);
    if (photo.kind === "error") return fail(photo.error);
    if (photo.kind === "empty") return fail(`${who}: please upload a photo of the player.`);
    files.push({ aadhaar, idCard, photo });
  }
  if (formData.get("consent") !== "on") return fail("Please confirm the details are correct and agree to the terms.");

  try {
    return await withTransaction(async (db) => {
      const { rows } = await db.query<{
        name: string; entry_fee: string; can_register: boolean; jersey_enabled: boolean; kind: string; min: number; max: number;
      }>(
        `SELECT name, entry_fee, jersey_enabled, kind, team_min_players AS min, team_max_players AS max,
                (registration_open AND published AND coalesce(register_by, ${startSql("tournaments")}) >= (now() AT TIME ZONE 'Asia/Kolkata')::date) AS can_register
         FROM tournaments WHERE id = $1 FOR SHARE`,
        [tournamentId],
      );
      const t = rows[0];
      if (!t) return fail("This tournament no longer exists.");
      if (!t.can_register) return fail("Registrations for this tournament are closed.");
      if (t.kind !== "corporate") return fail("This tournament takes individual player registrations. Reload the page.");
      if (count < t.min || count > t.max) {
        return fail(t.min === t.max ? `A team must have exactly ${t.min} players.` : `A team must have ${t.min} to ${t.max} players. You've added ${count}.`);
      }
      const paid = Number(t.entry_fee) > 0;
      if (paid && values.paymentRef && !PAYMENT_REF_RE.test(values.paymentRef)) {
        return fail("The UPI transaction ID (UTR) should be 6 or more letters and numbers, or leave it blank.");
      }
      if (paid && paymentProof.kind !== "file") return fail("Please upload the screenshot of your UPI payment.");
      if (t.jersey_enabled) {
        const missing = players.findIndex((p) => !p.jerseySize);
        if (missing >= 0) return fail(`Player ${missing + 1} (${players[missing].name}): please choose a jersey size.`);
      } else {
        for (const p of players) p.jerseySize = p.jerseyName = p.jerseyNumber = "";
      }

      const dupTeam = await db.query(
        "SELECT 1 FROM tournament_teams WHERE tournament_id = $1 AND lower(company_name) = lower($2) AND lower(team_name) = lower($3)",
        [tournamentId, values.companyName, values.teamName],
      );
      if (dupTeam.rows[0]) return fail(`${values.companyName} already has a team called ${values.teamName}. Use a different team name, or call us.`);
      const dupPlayers = await db.query<{ phone: string }>(
        "SELECT phone FROM tournament_registrations WHERE tournament_id = $1 AND phone = ANY($2)",
        [tournamentId, players.map((p) => phoneKey(p.phone))],
      );
      if (dupPlayers.rows[0]) {
        const i = players.findIndex((p) => phoneKey(p.phone) === dupPlayers.rows[0].phone);
        return fail(`Player ${i + 1} (${players[i].name}) is already registered for this tournament with mobile ${players[i].phone}.`);
      }

      const proofId = paid && paymentProof.kind === "file" ? await saveUpload(db, "payment_proof", paymentProof) : null;
      const team = await db.query<{ id: string }>(
        `INSERT INTO tournament_teams (tournament_id, company_name, team_name, contact_name, contact_phone, contact_email, payment_ref, payment_proof_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
        [tournamentId, values.companyName, values.teamName, values.contactName, phoneKey(values.contactPhone), values.contactEmail, paid ? values.paymentRef : "", proofId],
      );
      const teamId = team.rows[0].id;
      for (const [i, p] of players.entries()) {
        const aadhaarId = await saveUpload(db, "aadhaar", files[i].aadhaar);
        const idCardId = await saveUpload(db, "company_id_card", files[i].idCard);
        const photoId = await saveUpload(db, "player_photo", files[i].photo);
        await db.query(
          `INSERT INTO tournament_registrations (tournament_id, team_id, player_name, phone, email, employee_id, is_captain,
             aadhaar_id, company_id_card_id, photo_id, player_role, batting_style, bowling_style, previous_team,
             jersey_size, jersey_name, jersey_number)
           VALUES ($1, $2, $3, $4, '', $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)`,
          [
            tournamentId, teamId, p.name, phoneKey(p.phone), p.employeeId, i === captain, aadhaarId, idCardId, photoId,
            p.role, p.batting, p.bowling, "", p.jerseySize, p.jerseyName, p.jerseyNumber,
          ],
        );
      }
      return { ok: true as const, team: values.teamName, players: count, tournament: t.name };
    });
  } catch (err) {
    // Two submissions at the same moment: the unique indexes catch the second one.
    if ((err as { code?: string }).code === "23505") {
      return fail("This team, or one of its players' mobile numbers, was registered a moment ago. Check with us before trying again.");
    }
    console.error("team registration failed", err);
    return fail("Sorry, something went wrong. Please try again, or call us.");
  }
}
