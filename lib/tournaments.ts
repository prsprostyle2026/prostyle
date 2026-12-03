import "server-only";
import { query } from "./db";
import { isUuid } from "./documents";
import type { RegStatus } from "./tournament-options";
import { uploadUrl } from "./uploads";

const IST = (col: string) => `to_char(${col} AT TIME ZONE 'Asia/Kolkata', 'DD Mon YYYY, HH12:MI AM')`;
const TODAY_IST = "(now() AT TIME ZONE 'Asia/Kolkata')::date";

export type Tournament = {
  id: string;
  name: string;
  description: string;
  venue: string;
  startsOn: string; // yyyy-mm-dd
  endsOn: string | null;
  registerBy: string | null;
  entryFee: number;
  upiId: string;
  bannerUrl: string | null;
  upiQrUrl: string | null;
  registrationOpen: boolean; // the staff switch
  published: boolean;
  jerseyEnabled: boolean; // ask for jersey size, name and number when registering
  canRegister: boolean; // switch on, published, and before the last date
  finished: boolean; // last day has passed
  registered: number; // registrations not rejected
};

const COLUMNS = `t.id, t.name, t.description, t.venue,
  to_char(t.starts_on, 'YYYY-MM-DD') AS "startsOn", to_char(t.ends_on, 'YYYY-MM-DD') AS "endsOn",
  to_char(t.register_by, 'YYYY-MM-DD') AS "registerBy", t.entry_fee::float8 AS "entryFee", t.upi_id AS "upiId",
  t.banner_id AS "bannerId", t.upi_qr_id AS "upiQrId", t.registration_open AS "registrationOpen", t.published, t.jersey_enabled AS "jerseyEnabled",
  (t.registration_open AND t.published AND coalesce(t.register_by, t.starts_on) >= ${TODAY_IST}) AS "canRegister",
  (coalesce(t.ends_on, t.starts_on) < ${TODAY_IST}) AS finished,
  (SELECT count(*)::int FROM tournament_registrations r WHERE r.tournament_id = t.id AND r.status <> 'rejected') AS registered`;

type Row = Omit<Tournament, "bannerUrl" | "upiQrUrl"> & { bannerId: string | null; upiQrId: string | null };
const toTournament = ({ bannerId, upiQrId, ...t }: Row): Tournament => ({ ...t, bannerUrl: uploadUrl(bannerId), upiQrUrl: uploadUrl(upiQrId) });

// Upcoming first (soonest at the top), then past ones (most recent first).
const ORDER = `ORDER BY (coalesce(t.ends_on, t.starts_on) < ${TODAY_IST}),
  CASE WHEN coalesce(t.ends_on, t.starts_on) >= ${TODAY_IST} THEN t.starts_on END ASC,
  t.starts_on DESC`;

export async function getTournaments({ includeHidden = false } = {}): Promise<Tournament[]> {
  const { rows } = await query<Row>(`SELECT ${COLUMNS} FROM tournaments t ${includeHidden ? "" : "WHERE t.published"} ${ORDER}`);
  return rows.map(toTournament);
}

export async function getTournament(id: string, { includeHidden = false } = {}): Promise<Tournament | null> {
  if (!isUuid(id)) return null;
  const { rows } = await query<Row>(
    `SELECT ${COLUMNS} FROM tournaments t WHERE t.id = $1 ${includeHidden ? "" : "AND t.published"}`,
    [id],
  );
  return rows[0] ? toTournament(rows[0]) : null;
}

export type Registration = {
  id: string;
  playerName: string;
  phone: string;
  email: string;
  aadhaarUrl: string;
  aadhaarIsPdf: boolean;
  photoUrl: string;
  paymentRef: string;
  paymentProofUrl: string | null; // screenshot of the UPI payment
  paymentProofIsPdf: boolean;
  playerRole: string;
  battingStyle: string;
  bowlingStyle: string;
  dateOfBirth: string | null; // yyyy-mm-dd
  age: number | null; // on the tournament's first day
  city: string;
  jerseySize: string;
  jerseyName: string;
  jerseyNumber: string;
  previousTeam: string;
  achievements: string;
  status: RegStatus;
  statusNote: string;
  createdAt: string;
  updatedBy: string | null;
  updatedAt: string;
};

export async function getRegistrations(tournamentId: string): Promise<Registration[]> {
  if (!isUuid(tournamentId)) return [];
  const { rows } = await query<Omit<Registration, "aadhaarUrl" | "photoUrl" | "paymentProofUrl"> & { aadhaarId: string; photoId: string; paymentProofId: string | null }>(
    `SELECT r.id, r.player_name AS "playerName", r.phone, r.email, r.aadhaar_id AS "aadhaarId",
            a.content_type = 'application/pdf' AS "aadhaarIsPdf", r.photo_id AS "photoId",
            r.payment_ref AS "paymentRef", r.payment_proof_id AS "paymentProofId",
            coalesce(pp.content_type = 'application/pdf', false) AS "paymentProofIsPdf", r.status, r.status_note AS "statusNote",
            r.player_role AS "playerRole", r.batting_style AS "battingStyle", r.bowling_style AS "bowlingStyle",
            to_char(r.date_of_birth, 'YYYY-MM-DD') AS "dateOfBirth",
            extract(year FROM age(t.starts_on, r.date_of_birth))::int AS age,
            r.city, r.jersey_size AS "jerseySize", r.jersey_name AS "jerseyName", r.jersey_number AS "jerseyNumber",
            r.previous_team AS "previousTeam", r.achievements,
            ${IST("r.created_at")} AS "createdAt", r.updated_by AS "updatedBy", ${IST("r.updated_at")} AS "updatedAt"
     FROM tournament_registrations r
     JOIN tournaments t ON t.id = r.tournament_id
     JOIN uploads a ON a.id = r.aadhaar_id
     LEFT JOIN uploads pp ON pp.id = r.payment_proof_id
     WHERE r.tournament_id = $1
     ORDER BY r.created_at`,
    [tournamentId],
  );
  return rows.map(({ aadhaarId, photoId, paymentProofId, ...r }) => ({
    ...r,
    aadhaarUrl: `/files/${aadhaarId}`,
    photoUrl: `/files/${photoId}`,
    paymentProofUrl: paymentProofId ? `/files/${paymentProofId}` : null,
  }));
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const parts = (d: string) => {
  const date = new Date(`${d}T00:00:00Z`);
  return { wd: DAYS[date.getUTCDay()], day: date.getUTCDate(), mon: MONTHS[date.getUTCMonth()], year: date.getUTCFullYear() };
};

// "Sat 10 Jan 2027", "Sat 10 – Sun 11 Jan 2027" or "Sat 30 Jan – Sun 7 Feb 2027"
export function dateRange(start: string, end: string | null) {
  const a = parts(start);
  if (!end || end === start) return `${a.wd} ${a.day} ${a.mon} ${a.year}`;
  const b = parts(end);
  const from = a.year !== b.year ? `${a.wd} ${a.day} ${a.mon} ${a.year}` : a.mon !== b.mon ? `${a.wd} ${a.day} ${a.mon}` : `${a.wd} ${a.day}`;
  return `${from} – ${b.wd} ${b.day} ${b.mon} ${b.year}`;
}

// "11 Dec 2026"
export const shortDate = (d: string) => {
  const p = parts(d);
  return `${p.day} ${p.mon} ${p.year}`;
};
