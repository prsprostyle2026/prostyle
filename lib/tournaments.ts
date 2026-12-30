import "server-only";
import { query } from "./db";
import { isUuid } from "./documents";
import { endSql, startSql, weekLabel, type RegStatus, type TournamentKind } from "./tournament-options";
import { uploadUrl } from "./uploads";

const IST = (col: string) => `to_char(${col} AT TIME ZONE 'Asia/Kolkata', 'DD Mon YYYY, HH12:MI AM')`;
const TODAY_IST = "(now() AT TIME ZONE 'Asia/Kolkata')::date";

export type Tournament = {
  id: string;
  name: string;
  description: string;
  venue: string;
  startsOn: string | null; // yyyy-mm-dd; null while only the week is known
  startMonth: string; // yyyy-mm
  startWeek: number; // 1 to 4
  firstDay: string; // yyyy-mm-dd: the exact start, else the first day of its week
  endsOn: string | null;
  registerBy: string | null;
  entryFee: number;
  upiId: string;
  bannerUrl: string | null;
  upiQrUrl: string | null;
  registrationOpen: boolean; // the staff switch
  published: boolean;
  jerseyEnabled: boolean; // ask for jersey size, name and number when registering
  kind: TournamentKind; // open: players register one by one; corporate: companies register a team
  teamMinPlayers: number; // corporate only
  teamMaxPlayers: number;
  canRegister: boolean; // switch on, published, and before the last date
  finished: boolean; // last day has passed
  registered: number; // registrations (players) not rejected
  teams: number; // corporate teams not rejected
};

const COLUMNS = `t.id, t.name, t.description, t.venue,
  to_char(t.starts_on, 'YYYY-MM-DD') AS "startsOn", to_char(t.ends_on, 'YYYY-MM-DD') AS "endsOn",
  to_char(t.start_month, 'YYYY-MM') AS "startMonth", t.start_week AS "startWeek", to_char(${startSql("t")}, 'YYYY-MM-DD') AS "firstDay",
  to_char(t.register_by, 'YYYY-MM-DD') AS "registerBy", t.entry_fee::float8 AS "entryFee", t.upi_id AS "upiId",
  t.banner_id AS "bannerId", t.upi_qr_id AS "upiQrId", t.registration_open AS "registrationOpen", t.published, t.jersey_enabled AS "jerseyEnabled",
  t.kind, t.team_min_players AS "teamMinPlayers", t.team_max_players AS "teamMaxPlayers",
  (t.registration_open AND t.published AND coalesce(t.register_by, ${startSql("t")}) >= ${TODAY_IST}) AS "canRegister",
  (${endSql("t")} < ${TODAY_IST}) AS finished,
  (SELECT count(*)::int FROM tournament_registrations r WHERE r.tournament_id = t.id AND r.status <> 'rejected') AS registered,
  (SELECT count(*)::int FROM tournament_teams tt WHERE tt.tournament_id = t.id AND tt.status <> 'rejected') AS teams`;

type Row = Omit<Tournament, "bannerUrl" | "upiQrUrl"> & { bannerId: string | null; upiQrId: string | null };
const toTournament = ({ bannerId, upiQrId, ...t }: Row): Tournament => ({ ...t, bannerUrl: uploadUrl(bannerId), upiQrUrl: uploadUrl(upiQrId) });

// Upcoming first (soonest at the top), then past ones (most recent first).
const ORDER = `ORDER BY (${endSql("t")} < ${TODAY_IST}),
  CASE WHEN ${endSql("t")} >= ${TODAY_IST} THEN ${startSql("t")} END ASC,
  ${startSql("t")} DESC`;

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
  regNo: number | null; // 1, 2, 3... per open tournament; null for corporate team players
  playerName: string;
  phone: string;
  email: string;
  aadhaarUrl: string | null; // null for icon players added at the auction without registering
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
  // Corporate tournaments: the player's team, and the extra documents asked for.
  teamId: string | null;
  companyName: string;
  teamName: string;
  employeeId: string;
  companyIdCardUrl: string | null;
  companyIdCardIsPdf: boolean;
  isCaptain: boolean;
  status: RegStatus;
  statusNote: string;
  createdAt: string;
  updatedBy: string | null;
  updatedAt: string;
};

export async function getRegistrations(tournamentId: string): Promise<Registration[]> {
  if (!isUuid(tournamentId)) return [];
  const { rows } = await query<
    Omit<Registration, "aadhaarUrl" | "photoUrl" | "paymentProofUrl" | "companyIdCardUrl"> & {
      aadhaarId: string | null; photoId: string; paymentProofId: string | null; companyIdCardId: string | null;
    }
  >(
    `SELECT r.id, r.reg_no AS "regNo", r.player_name AS "playerName", r.phone, r.email, r.aadhaar_id AS "aadhaarId",
            coalesce(a.content_type = 'application/pdf', false) AS "aadhaarIsPdf", r.photo_id AS "photoId",
            r.payment_ref AS "paymentRef", r.payment_proof_id AS "paymentProofId",
            coalesce(pp.content_type = 'application/pdf', false) AS "paymentProofIsPdf", r.status, r.status_note AS "statusNote",
            r.player_role AS "playerRole", r.batting_style AS "battingStyle", r.bowling_style AS "bowlingStyle",
            to_char(r.date_of_birth, 'YYYY-MM-DD') AS "dateOfBirth",
            extract(year FROM age(t.starts_on, r.date_of_birth))::int AS age,
            r.city, r.jersey_size AS "jerseySize", r.jersey_name AS "jerseyName", r.jersey_number AS "jerseyNumber",
            r.previous_team AS "previousTeam", r.achievements,
            r.team_id AS "teamId", coalesce(tm.company_name, '') AS "companyName", coalesce(tm.team_name, '') AS "teamName",
            r.employee_id AS "employeeId", r.company_id_card_id AS "companyIdCardId",
            coalesce(ic.content_type = 'application/pdf', false) AS "companyIdCardIsPdf", r.is_captain AS "isCaptain",
            ${IST("r.created_at")} AS "createdAt", r.updated_by AS "updatedBy", ${IST("r.updated_at")} AS "updatedAt"
     FROM tournament_registrations r
     JOIN tournaments t ON t.id = r.tournament_id
     LEFT JOIN uploads a ON a.id = r.aadhaar_id
     LEFT JOIN uploads pp ON pp.id = r.payment_proof_id
     LEFT JOIN uploads ic ON ic.id = r.company_id_card_id
     LEFT JOIN tournament_teams tm ON tm.id = r.team_id
     WHERE r.tournament_id = $1
     ORDER BY tm.created_at NULLS FIRST, r.reg_no, r.created_at, r.is_captain DESC`,
    [tournamentId],
  );
  return rows.map(({ aadhaarId, photoId, paymentProofId, companyIdCardId, ...r }) => ({
    ...r,
    aadhaarUrl: aadhaarId ? `/files/${aadhaarId}` : null,
    photoUrl: `/files/${photoId}`,
    paymentProofUrl: paymentProofId ? `/files/${paymentProofId}` : null,
    companyIdCardUrl: companyIdCardId ? `/files/${companyIdCardId}` : null,
  }));
}

// A company's team in a corporate tournament. The entry fee is paid per team.
export type Team = {
  id: string;
  companyName: string;
  teamName: string;
  contactName: string;
  contactPhone: string;
  contactEmail: string;
  paymentRef: string;
  paymentProofUrl: string | null;
  paymentProofIsPdf: boolean;
  status: RegStatus;
  statusNote: string;
  createdAt: string;
  updatedBy: string | null;
  updatedAt: string;
};

export async function getTeams(tournamentId: string): Promise<Team[]> {
  if (!isUuid(tournamentId)) return [];
  const { rows } = await query<Omit<Team, "paymentProofUrl"> & { paymentProofId: string | null }>(
    `SELECT tm.id, tm.company_name AS "companyName", tm.team_name AS "teamName", tm.contact_name AS "contactName",
            tm.contact_phone AS "contactPhone", tm.contact_email AS "contactEmail", tm.payment_ref AS "paymentRef",
            tm.payment_proof_id AS "paymentProofId", coalesce(pp.content_type = 'application/pdf', false) AS "paymentProofIsPdf",
            tm.status, tm.status_note AS "statusNote",
            ${IST("tm.created_at")} AS "createdAt", tm.updated_by AS "updatedBy", ${IST("tm.updated_at")} AS "updatedAt"
     FROM tournament_teams tm LEFT JOIN uploads pp ON pp.id = tm.payment_proof_id
     WHERE tm.tournament_id = $1
     ORDER BY tm.created_at`,
    [tournamentId],
  );
  return rows.map(({ paymentProofId, ...t }) => ({ ...t, paymentProofUrl: paymentProofId ? `/files/${paymentProofId}` : null }));
}

// "₹500 per player" or "₹5,000 per team".
export const feeUnit = (t: Pick<Tournament, "kind">) => (t.kind === "corporate" ? "team" : "player");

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

// "Sat 10 – Sun 11 Jan 2027" when the exact date is known, else "2nd week of Jan 2027".
export function whenLabel(t: Pick<Tournament, "startsOn" | "endsOn" | "startMonth" | "startWeek">) {
  if (t.startsOn) return dateRange(t.startsOn, t.endsOn);
  const [y, m] = t.startMonth.split("-").map(Number);
  return `${weekLabel(t.startWeek)} of ${MONTHS[m - 1]} ${y}`;
}

// "11 Dec 2026"
export const shortDate = (d: string) => {
  const p = parts(d);
  return `${p.day} ${p.mon} ${p.year}`;
};
