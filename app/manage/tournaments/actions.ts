"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { diff, writeAudit } from "@/lib/audit";
import { MIN_PASSWORD_LENGTH, USERNAME_RULE, hashPassword, requireAnyUser, requireUser, type SessionUser } from "@/lib/auth";
import { query, withTransaction, type PoolClient } from "@/lib/db";
import { isUuid } from "@/lib/documents";
import { rupees } from "@/lib/format";
import { whenLabel } from "@/lib/tournaments";
import { IMAGE_TYPES, LIMITS, REG_STATUS_LABELS, START_WEEKS, TEAM_SIZE, weekOfMonth, TOURNAMENT_KINDS, TOURNAMENT_KIND_LABELS, type TournamentKind, isRegStatus } from "@/lib/tournament-options";
import { readUpload, saveUpload } from "@/lib/uploads";

export type TournamentFormState = { error?: string; values?: Record<string, string> } | undefined;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const UPI_RE = /^[\w.-]{2,256}@[a-zA-Z][a-zA-Z0-9.-]{1,64}$/;

// Create a tournament (id = null) or update one. Banner and UPI QR are optional on edit:
// leaving them empty keeps the current images.
export async function saveTournament(id: string | null, _prev: TournamentFormState, formData: FormData): Promise<TournamentFormState> {
  const actor = await requireUser();
  const get = (k: string, max = 200) => String(formData.get(k) ?? "").trim().slice(0, max);
  const values = {
    name: get("name", LIMITS.name),
    description: get("description", LIMITS.description),
    venue: get("venue", LIMITS.venue),
    startsOn: get("startsOn"),
    startMonth: get("startMonth", 7),
    startWeek: get("startWeek", 1),
    endsOn: get("endsOn"),
    registerBy: get("registerBy"),
    entryFee: get("entryFee"),
    upiId: get("upiId", LIMITS.upiId),
    registrationOpen: formData.get("registrationOpen") === "on" ? "on" : "",
    published: formData.get("published") === "on" ? "on" : "",
    jerseyEnabled: formData.get("jerseyEnabled") === "on" ? "on" : "",
    kind: get("kind", 20),
    teamMinPlayers: get("teamMinPlayers", 3),
    teamMaxPlayers: get("teamMaxPlayers", 3),
  };
  const fail = (error: string): TournamentFormState => ({ error, values });

  if (id !== null && !isUuid(id)) return fail("This tournament no longer exists.");
  if (values.name.length < 3) return fail("Enter the tournament name.");
  // The month and week are always set; an exact start date, when given, decides them.
  if (values.startsOn) {
    if (!DATE_RE.test(values.startsOn)) return fail("The start date doesn't look right.");
    values.startMonth = values.startsOn.slice(0, 7);
    values.startWeek = String(weekOfMonth(Number(values.startsOn.slice(8, 10))));
  } else {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(values.startMonth)) return fail("Choose the month the tournament starts in.");
    if (!(START_WEEKS as readonly number[]).includes(Number(values.startWeek))) return fail("Choose the week the tournament starts in.");
  }
  const week = Number(values.startWeek);
  const weekDay = (d: number) => `${values.startMonth}-${String(d).padStart(2, "0")}`;
  const firstDay = values.startsOn || weekDay((week - 1) * 7 + 1);
  const lastDay = values.endsOn || values.startsOn || weekDay((week - 1) * 7 + 7);
  if (values.endsOn && (!DATE_RE.test(values.endsOn) || values.endsOn < firstDay)) return fail("The end date can't be before the start.");
  if (values.registerBy && (!DATE_RE.test(values.registerBy) || values.registerBy > lastDay)) {
    return fail("The last day to register must be on or before the tournament's last day.");
  }
  const fee = values.entryFee === "" ? 0 : Math.round(Number(values.entryFee) * 100) / 100;
  if (!Number.isFinite(fee) || fee < 0 || fee >= 1e8) return fail("Enter the entry fee in rupees (0 for free).");
  if (values.upiId && !UPI_RE.test(values.upiId)) return fail("The UPI ID doesn't look right. It should look like name@okaxis.");
  if (!(TOURNAMENT_KINDS as readonly string[]).includes(values.kind)) return fail("Choose the tournament type.");
  const kind = values.kind as TournamentKind;
  // Team sizes only matter for corporate tournaments; open ones keep whatever was stored.
  const teamMin = kind === "corporate" ? Number(values.teamMinPlayers) : null;
  const teamMax = kind === "corporate" ? Number(values.teamMaxPlayers) : null;
  if (kind === "corporate") {
    const ok = (n: number | null) => Number.isInteger(n) && n! >= TEAM_SIZE.min && n! <= TEAM_SIZE.max;
    if (!ok(teamMin) || !ok(teamMax)) return fail(`Team sizes must be ${TEAM_SIZE.min} to ${TEAM_SIZE.max} players.`);
    if (teamMin! > teamMax!) return fail("The fewest players per team can't be more than the most players.");
  }

  const banner = await readUpload(formData.get("banner"), "Tournament image", IMAGE_TYPES);
  if (banner.kind === "error") return fail(banner.error);
  const qr = await readUpload(formData.get("upiQr"), "UPI QR image", IMAGE_TYPES);
  if (qr.kind === "error") return fail(qr.error);

  const result = await withTransaction(async (db) => {
    let current: { upi_qr_id: string | null; upi_id: string; kind: string; regs: number } | undefined;
    let before: Record<string, string> | undefined;
    if (id) {
      const { rows } = await db.query<Record<string, string> & { upi_qr_id: string | null; upi_id: string; kind: string; regs: number }>(
        `SELECT name, description, venue, coalesce(to_char(starts_on, 'YYYY-MM-DD'), '') AS "startsOn",
                to_char(start_month, 'YYYY-MM') AS "startMonth", start_week AS "startWeek",
                coalesce(to_char(ends_on, 'YYYY-MM-DD'), '') AS "endsOn", coalesce(to_char(register_by, 'YYYY-MM-DD'), '') AS "registerBy",
                entry_fee::text AS "entryFee", upi_id, upi_qr_id,
                CASE WHEN registration_open THEN 'Open' ELSE 'Closed' END AS "registrationOpen",
                CASE WHEN published THEN 'Enabled' ELSE 'Disabled' END AS published,
                CASE WHEN jersey_enabled THEN 'Asked' ELSE 'Not asked' END AS "jerseyEnabled",
                kind, team_min_players::text AS "teamMinPlayers", team_max_players::text AS "teamMaxPlayers",
                (SELECT count(*)::int FROM tournament_registrations r WHERE r.tournament_id = t.id) AS regs
         FROM tournaments t WHERE id = $1 FOR UPDATE`,
        [id],
      );
      if (!rows[0]) return { error: "This tournament no longer exists." };
      if (rows[0].regs > 0 && rows[0].kind !== kind) return { error: "Players have registered, so the tournament type can't be changed." };
      current = rows[0];
      const r = rows[0];
      before = {
        name: r.name, description: r.description, venue: r.venue, endsOn: r.endsOn, registerBy: r.registerBy,
        when: whenLabel({ startsOn: r.startsOn || null, endsOn: r.endsOn || null, startMonth: r.startMonth, startWeek: Number(r.startWeek) }),
        entryFee: rupees(Number(r.entryFee)), upiId: r.upi_id, registrationOpen: r.registrationOpen, published: r.published, jerseyEnabled: r.jerseyEnabled,
        kind: TOURNAMENT_KIND_LABELS[r.kind as TournamentKind] ?? r.kind, teamMinPlayers: r.teamMinPlayers, teamMaxPlayers: r.teamMaxPlayers,
      };
    }
    if (fee > 0 && qr.kind === "empty" && !current?.upi_qr_id && !values.upiId) {
      return { error: "Upload the UPI QR image (or enter a UPI ID) so players can pay the entry fee." };
    }

    const bannerId = banner.kind === "file" ? await saveUpload(db, "tournament_banner", banner) : null;
    const qrId = qr.kind === "file" ? await saveUpload(db, "upi_qr", qr) : null;
    const params = [
      values.name, values.description, values.venue, values.startsOn || null, values.endsOn || null, values.registerBy || null,
      fee, values.upiId, values.registrationOpen === "on", values.published === "on", actor, bannerId, qrId, values.jerseyEnabled === "on",
      kind, teamMin, teamMax, `${values.startMonth}-01`, week,
    ];

    let tournamentId: string;
    if (id) {
      await db.query(
        `UPDATE tournaments SET name = $1, description = $2, venue = $3, starts_on = $4, ends_on = $5, register_by = $6,
                entry_fee = $7, upi_id = $8, registration_open = $9, published = $10, updated_by = $11, updated_at = now(),
                banner_id = coalesce($12, banner_id), upi_qr_id = coalesce($13, upi_qr_id), jersey_enabled = $14,
                kind = $15, team_min_players = coalesce($16, team_min_players), team_max_players = coalesce($17, team_max_players),
                start_month = $18, start_week = $19
         WHERE id = $20`,
        [...params, id],
      );
      tournamentId = id;
      const after = {
        ...values,
        entryFee: rupees(fee),
        registrationOpen: values.registrationOpen ? "Open" : "Closed",
        published: values.published ? "Enabled" : "Disabled",
        jerseyEnabled: values.jerseyEnabled ? "Asked" : "Not asked",
        kind: TOURNAMENT_KIND_LABELS[kind],
        teamMinPlayers: teamMin === null ? before!.teamMinPlayers : String(teamMin),
        teamMaxPlayers: teamMax === null ? before!.teamMaxPlayers : String(teamMax),
        when: whenLabel({ startsOn: values.startsOn || null, endsOn: values.endsOn || null, startMonth: values.startMonth, startWeek: week }),
      };
      const changes = diff(before!, after, {
        name: "Name", description: "Description", venue: "Venue", when: "Dates", endsOn: "Ends", registerBy: "Register by",
        entryFee: "Entry fee", upiId: "UPI ID", registrationOpen: "Registrations", published: "Public page", jerseyEnabled: "Jersey details",
        kind: "Type", teamMinPlayers: "Fewest players per team", teamMaxPlayers: "Most players per team",
      }) ?? {};
      if (bannerId) changes["Tournament image"] = { from: "old image", to: "new image" };
      if (qrId) changes["UPI QR"] = { from: "old image", to: "new image" };
      if (Object.keys(changes).length) {
        await writeAudit(db, { customerId: null, entity: "tournament", entityId: id, action: "updated", summary: `Tournament ${values.name} updated`, changes, actor });
      }
    } else {
      const { rows } = await db.query<{ id: string }>(
        `INSERT INTO tournaments (name, description, venue, starts_on, ends_on, register_by, entry_fee, upi_id,
                                  registration_open, published, created_by, banner_id, upi_qr_id, jersey_enabled,
                                  kind, team_min_players, team_max_players, start_month, start_week)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, coalesce($16, 11), coalesce($17, 15), $18, $19) RETURNING id`,
        params,
      );
      tournamentId = rows[0].id;
      await writeAudit(db, { customerId: null, entity: "tournament", entityId: tournamentId, action: "created", summary: `Tournament ${values.name} created`, actor });
    }
    return { id: tournamentId };
  });

  if ("error" in result) return fail(result.error!);
  redirect(`/manage/tournaments/${result.id}?saved=1`);
}

export type StatusState = { error?: string; saved?: boolean } | undefined;

// Staff may check any tournament's registrations; a tournament login only those of the tournaments it was given.
async function mayCheck(db: PoolClient, user: SessionUser, tournamentId: string) {
  if (user.role === "staff") return true;
  const { rows } = await db.query("SELECT 1 FROM tournament_user_access WHERE user_id = $1 AND tournament_id = $2", [user.id, tournamentId]);
  return rows.length > 0;
}

// Staff, or the tournament's organiser login, confirm a registration once the payment and Aadhaar
// are checked, or reject it.
export async function setRegistrationStatus(registrationId: string, _prev: StatusState, formData: FormData): Promise<StatusState> {
  const user = await requireAnyUser();
  const actor = user.username;
  const status = String(formData.get("status") ?? "");
  const note = String(formData.get("note") ?? "").trim().slice(0, LIMITS.note);
  if (!isUuid(registrationId)) return { error: "This registration no longer exists." };
  if (!isRegStatus(status)) return { error: "Choose a status." };
  if (status === "rejected" && note.length < 3) return { error: "Give a reason for rejecting, e.g. Payment not received." };

  const error = await withTransaction(async (db) => {
    const { rows } = await db.query<{ player_name: string; status: string; status_note: string; tournament: string; tournament_id: string }>(
      `SELECT r.player_name, r.status, r.status_note, t.name AS tournament, t.id AS tournament_id
       FROM tournament_registrations r JOIN tournaments t ON t.id = r.tournament_id
       WHERE r.id = $1 FOR UPDATE OF r`,
      [registrationId],
    );
    const r = rows[0];
    if (!r || !(await mayCheck(db, user, r.tournament_id))) return "This registration no longer exists.";
    if (r.status === status && r.status_note === note) return null;
    await db.query(
      "UPDATE tournament_registrations SET status = $2, status_note = $3, updated_by = $4, updated_at = now() WHERE id = $1",
      [registrationId, status, note, actor],
    );
    await writeAudit(db, {
      customerId: null,
      entity: "registration",
      entityId: registrationId,
      action: "updated",
      summary: `${r.player_name} (${r.tournament}): ${REG_STATUS_LABELS[status]}${note ? ` (${note})` : ""}`,
      changes: diff(
        { status: REG_STATUS_LABELS[r.status as keyof typeof REG_STATUS_LABELS] ?? r.status, note: r.status_note },
        { status: REG_STATUS_LABELS[status], note },
        { status: "Status", note: "Note" },
      ),
      actor,
    });
    return null;
  });
  if (error) return { error };
  refresh();
  return { saved: true };
}

// Corporate tournaments: staff, or the tournament's organiser login, confirm a team once the payment
// and every player's documents are checked, or reject it. The team's players get the same status.
export async function setTeamStatus(teamId: string, _prev: StatusState, formData: FormData): Promise<StatusState> {
  const user = await requireAnyUser();
  const actor = user.username;
  const status = String(formData.get("status") ?? "");
  const note = String(formData.get("note") ?? "").trim().slice(0, LIMITS.note);
  if (!isUuid(teamId)) return { error: "This team no longer exists." };
  if (!isRegStatus(status)) return { error: "Choose a status." };
  if (status === "rejected" && note.length < 3) return { error: "Give a reason for rejecting, e.g. Payment not received." };

  const error = await withTransaction(async (db) => {
    const { rows } = await db.query<{ team_name: string; company_name: string; status: string; status_note: string; tournament: string; tournament_id: string }>(
      `SELECT tm.team_name, tm.company_name, tm.status, tm.status_note, t.name AS tournament, t.id AS tournament_id
       FROM tournament_teams tm JOIN tournaments t ON t.id = tm.tournament_id
       WHERE tm.id = $1 FOR UPDATE OF tm`,
      [teamId],
    );
    const tm = rows[0];
    if (!tm || !(await mayCheck(db, user, tm.tournament_id))) return "This team no longer exists.";
    if (tm.status === status && tm.status_note === note) return null;
    await db.query("UPDATE tournament_teams SET status = $2, status_note = $3, updated_by = $4, updated_at = now() WHERE id = $1", [teamId, status, note, actor]);
    await db.query(
      "UPDATE tournament_registrations SET status = $2, status_note = $3, updated_by = $4, updated_at = now() WHERE team_id = $1",
      [teamId, status, note, actor],
    );
    await writeAudit(db, {
      customerId: null,
      entity: "registration",
      entityId: teamId,
      action: "updated",
      summary: `Team ${tm.team_name} (${tm.company_name}, ${tm.tournament}): ${REG_STATUS_LABELS[status]}${note ? ` (${note})` : ""}`,
      changes: diff(
        { status: REG_STATUS_LABELS[tm.status as keyof typeof REG_STATUS_LABELS] ?? tm.status, note: tm.status_note },
        { status: REG_STATUS_LABELS[status], note },
        { status: "Status", note: "Note" },
      ),
      actor,
    });
    return null;
  });
  if (error) return { error };
  refresh();
  return { saved: true };
}

// Quick switches on the tournament page: disable/enable the tournament (public page) or close/reopen registrations.
export async function setTournamentSwitch(id: string, field: "published" | "registrationOpen", on: boolean): Promise<{ error: string } | void> {
  const actor = await requireUser();
  if (!isUuid(id)) return { error: "This tournament no longer exists." };
  const column = field === "published" ? "published" : "registration_open";
  const error = await withTransaction(async (db) => {
    const { rows } = await db.query<{ name: string; value: boolean }>(`SELECT name, ${column} AS value FROM tournaments WHERE id = $1 FOR UPDATE`, [id]);
    const t = rows[0];
    if (!t) return "This tournament no longer exists.";
    if (t.value === on) return null;
    await db.query(`UPDATE tournaments SET ${column} = $2, updated_by = $3, updated_at = now() WHERE id = $1`, [id, on, actor]);
    const [label, from, to] = field === "published"
      ? ["Public page", on ? "Disabled" : "Enabled", on ? "Enabled" : "Disabled"]
      : ["Registrations", on ? "Closed" : "Open", on ? "Open" : "Closed"];
    await writeAudit(db, {
      customerId: null,
      entity: "tournament",
      entityId: id,
      action: "updated",
      summary: field === "published" ? `Tournament ${t.name} ${on ? "enabled" : "disabled"}` : `Tournament ${t.name}: registrations ${on ? "reopened" : "closed"}`,
      changes: { [label]: { from, to } },
      actor,
    });
    return null;
  });
  if (error) return { error };
  refresh();
}

// Deletes the tournament for good: its registrations, the players' Aadhaar cards and photos, and its images.
// When players have registered, staff must type the tournament name to confirm.
export async function deleteTournament(id: string, confirmName = ""): Promise<{ error: string } | void> {
  const actor = await requireUser();
  if (!isUuid(id)) return { error: "This tournament no longer exists." };
  const error = await withTransaction(async (db) => {
    const { rows } = await db.query<{ name: string; regs: number; banner_id: string | null; upi_qr_id: string | null }>(
      `SELECT name, banner_id, upi_qr_id, (SELECT count(*)::int FROM tournament_registrations WHERE tournament_id = t.id) AS regs
       FROM tournaments t WHERE id = $1 FOR UPDATE`,
      [id],
    );
    const t = rows[0];
    if (!t) return "This tournament no longer exists.";
    const norm = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();
    if (t.regs > 0 && norm(confirmName) !== norm(t.name)) return "Type the tournament name exactly to confirm.";
    const regs = await db.query<{ aadhaar_id: string; photo_id: string; payment_proof_id: string | null; company_id_card_id: string | null }>(
      "DELETE FROM tournament_registrations WHERE tournament_id = $1 RETURNING aadhaar_id, photo_id, payment_proof_id, company_id_card_id",
      [id],
    );
    const teams = await db.query<{ payment_proof_id: string | null }>("DELETE FROM tournament_teams WHERE tournament_id = $1 RETURNING payment_proof_id", [id]);
    const auctionTeams = await db.query<{ logo_id: string | null }>("DELETE FROM auction_teams WHERE tournament_id = $1 RETURNING logo_id", [id]);
    // Tournament logins that could only see this tournament go with it.
    await db.query(
      `DELETE FROM staff_users u WHERE u.role = 'tournament'
         AND EXISTS (SELECT 1 FROM tournament_user_access a WHERE a.user_id = u.id AND a.tournament_id = $1)
         AND NOT EXISTS (SELECT 1 FROM tournament_user_access a WHERE a.user_id = u.id AND a.tournament_id <> $1)`,
      [id],
    );
    await db.query("DELETE FROM tournaments WHERE id = $1", [id]);
    const files = [
      t.banner_id, t.upi_qr_id,
      ...regs.rows.flatMap((r) => [r.aadhaar_id, r.photo_id, r.payment_proof_id, r.company_id_card_id]),
      ...teams.rows.map((r) => r.payment_proof_id),
      ...auctionTeams.rows.map((r) => r.logo_id),
    ].filter(Boolean);
    await db.query(
      `DELETE FROM uploads WHERE id = ANY($1)
         AND NOT EXISTS (SELECT 1 FROM tournaments WHERE banner_id = uploads.id OR upi_qr_id = uploads.id)
         AND NOT EXISTS (SELECT 1 FROM tournament_registrations
                         WHERE aadhaar_id = uploads.id OR photo_id = uploads.id OR payment_proof_id = uploads.id OR company_id_card_id = uploads.id)
         AND NOT EXISTS (SELECT 1 FROM tournament_teams WHERE payment_proof_id = uploads.id)
         AND NOT EXISTS (SELECT 1 FROM auction_teams WHERE logo_id = uploads.id)`,
      [files],
    );
    const n = regs.rowCount ?? 0;
    await writeAudit(db, {
      customerId: null,
      entity: "tournament",
      entityId: id,
      action: "deleted",
      summary: `Tournament ${t.name} deleted${n ? ` with ${n} registration${n === 1 ? "" : "s"}` : ""}`,
      actor,
    });
    return null;
  });
  if (error) return { error };
  redirect("/manage/tournaments?deleted=1");
}

export type LoginFormState = { error?: string; success?: string; username?: string } | undefined;

// Staff create a login for a tournament's organisers, or give an existing tournament login
// access to this tournament too. Staff usernames can't be used.
export async function addTournamentLogin(tournamentId: string, _prev: LoginFormState, formData: FormData): Promise<LoginFormState> {
  const actor = await requireUser();
  const username = String(formData.get("username") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!isUuid(tournamentId)) return { error: "This tournament no longer exists.", username };
  if (!USERNAME_RULE.test(username)) {
    return { error: "Username must be 2–32 characters: lowercase letters, numbers, dot, dash or underscore.", username };
  }

  const result = await withTransaction(async (db): Promise<LoginFormState> => {
    const t = (await db.query<{ name: string }>("SELECT name FROM tournaments WHERE id = $1 FOR SHARE", [tournamentId])).rows[0];
    if (!t) return { error: "This tournament no longer exists.", username };
    const existing = (await db.query<{ id: string; role: string }>("SELECT id, role FROM staff_users WHERE username = $1 FOR UPDATE", [username])).rows[0];
    let userId: string;
    let created = false;
    if (existing) {
      if (existing.role !== "tournament") return { error: `"${username}" is a staff username. Choose a different username.`, username };
      userId = existing.id;
      const dup = await db.query("SELECT 1 FROM tournament_user_access WHERE user_id = $1 AND tournament_id = $2", [userId, tournamentId]);
      if (dup.rows[0]) return { error: `${username} can already see this tournament.`, username };
    } else {
      if (password.length < MIN_PASSWORD_LENGTH) return { error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`, username };
      const { rows } = await db.query<{ id: string }>(
        "INSERT INTO staff_users (username, password_hash, role) VALUES ($1, $2, 'tournament') RETURNING id",
        [username, await hashPassword(password)],
      );
      userId = rows[0].id;
      created = true;
    }
    await db.query("INSERT INTO tournament_user_access (user_id, tournament_id, granted_by) VALUES ($1, $2, $3)", [userId, tournamentId, actor]);
    await writeAudit(db, {
      customerId: null,
      entity: "tournament",
      entityId: tournamentId,
      action: "updated",
      summary: `${created ? "Created login" : "Gave login"} ${username} access to tournament ${t.name}`,
      actor,
    });
    return {
      success: created
        ? `Created ${username}. They can sign in at /login and will only see this tournament. Share the password with them.`
        : `${username} already had a login; they can now see this tournament too. Their password wasn't changed.`,
    };
  });
  if (result?.success) refresh();
  return result;
}

// Takes a login's access to this tournament away. A login left with no tournaments is deleted.
export async function removeTournamentLogin(tournamentId: string, username: string): Promise<{ error: string } | void> {
  const actor = await requireUser();
  if (!isUuid(tournamentId)) return { error: "This tournament no longer exists." };
  const error = await withTransaction(async (db) => {
    const { rows } = await db.query<{ id: string; name: string }>(
      `SELECT u.id, t.name FROM tournament_user_access a
       JOIN staff_users u ON u.id = a.user_id AND u.role = 'tournament'
       JOIN tournaments t ON t.id = a.tournament_id
       WHERE a.tournament_id = $1 AND u.username = $2 FOR UPDATE OF a`,
      [tournamentId, username],
    );
    const row = rows[0];
    if (!row) return "This login doesn't have access to this tournament.";
    await db.query("DELETE FROM tournament_user_access WHERE user_id = $1 AND tournament_id = $2", [row.id, tournamentId]);
    const left = await db.query("SELECT 1 FROM tournament_user_access WHERE user_id = $1 LIMIT 1", [row.id]);
    if (!left.rows[0]) await db.query("DELETE FROM staff_users WHERE id = $1 AND role = 'tournament'", [row.id]);
    await writeAudit(db, {
      customerId: null,
      entity: "tournament",
      entityId: tournamentId,
      action: "updated",
      summary: `Removed login ${username} from tournament ${row.name}${left.rows[0] ? "" : " (login deleted)"}`,
      actor,
    });
    return null;
  });
  if (error) return { error };
  refresh();
}

// Staff set a new password for a tournament login that can see this tournament.
export async function resetTournamentLoginPassword(
  tournamentId: string,
  username: string,
  _prev: LoginFormState,
  formData: FormData,
): Promise<LoginFormState> {
  const actor = await requireUser();
  const password = String(formData.get("password") ?? "");
  if (!isUuid(tournamentId)) return { error: "This tournament no longer exists." };
  if (password.length < MIN_PASSWORD_LENGTH) return { error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.` };
  const { rowCount } = await query(
    `UPDATE staff_users u SET password_hash = $3, updated_at = now()
     WHERE u.username = $2 AND u.role = 'tournament'
       AND EXISTS (SELECT 1 FROM tournament_user_access a WHERE a.user_id = u.id AND a.tournament_id = $1)`,
    [tournamentId, username, await hashPassword(password)],
  );
  if (!rowCount) return { error: "This login doesn't have access to this tournament." };
  await query(
    `INSERT INTO audit_log (customer_id, entity, entity_id, action, summary, actor) VALUES (NULL, 'tournament', $1, 'updated', $2, $3)`,
    [tournamentId, `Password reset for login ${username}`, actor],
  );
  return { success: `New password set for ${username}. Share it with them.` };
}
