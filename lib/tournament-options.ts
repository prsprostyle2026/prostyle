// Shared by the tournament forms (browser) and their server actions.
import { SIZES } from "./size-chart";

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const AADHAAR_TYPES = [...IMAGE_TYPES, "application/pdf"] as const;
export const PAYMENT_PROOF_TYPES = AADHAAR_TYPES;

// Photos are shrunk in the browser before upload (see shrinkImage), so these limits are
// only reached by PDFs or browsers that can't shrink.
export const MAX_FILE_BYTES = 5 * 1024 * 1024;

export const REG_STATUSES = ["pending", "confirmed", "rejected"] as const;
export type RegStatus = (typeof REG_STATUSES)[number];
export const isRegStatus = (v: unknown): v is RegStatus => REG_STATUSES.includes(v as RegStatus);
export const REG_STATUS_LABELS: Record<RegStatus, string> = {
  pending: "Awaiting check",
  confirmed: "Confirmed",
  rejected: "Rejected",
};

export const LIMITS = {
  name: 120,
  description: 4000,
  venue: 200,
  upiId: 100,
  playerName: 100,
  email: 200,
  paymentRef: 40,
  note: 300,
};

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const PAYMENT_REF_RE = /^[A-Za-z0-9-]{6,40}$/;

export const fileSizeLabel = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

// ---- Cricket profile for the player auction ----
export const PLAYER_ROLES = ["Batsman", "Bowler", "All-rounder", "Wicket-keeper batsman"] as const;
// Plural, for filters: "Batsmen (4)".
export const PLAYER_ROLE_PLURALS: Record<string, string> = {
  Batsman: "Batsmen",
  Bowler: "Bowlers",
  "All-rounder": "All-rounders",
  "Wicket-keeper batsman": "Wicket-keepers",
};
export const BATTING_STYLES = ["Right-hand bat", "Left-hand bat"] as const;
export const BOWLING_STYLES = [
  "Does not bowl",
  "Right-arm fast",
  "Right-arm medium",
  "Right-arm off-spin",
  "Right-arm leg-spin",
  "Left-arm fast",
  "Left-arm medium",
  "Left-arm orthodox spin",
  "Left-arm wrist spin",
] as const;
// From the size chart: adult sizes first, then kids from 12Y down to 6Y.
export const JERSEY_SIZES: string[] = [
  ...SIZES.filter((s) => !s.kids).map((s) => s.size),
  ...SIZES.filter((s) => s.kids && s.chest >= 28).map((s) => s.size).reverse(),
];

// Jersey numbers can be anything, repeats included; the length only stops junk being pasted in.
export const PROFILE_LIMITS = { city: 80, jerseyName: 14, jerseyNumber: 50, previousTeam: 120, achievements: 600 };
export const MIN_AGE = 8;
export const MAX_AGE = 80;

// Age in whole years on a given date (both yyyy-mm-dd).
export function ageOn(dob: string, on: string) {
  const [y1, m1, d1] = dob.split("-").map(Number);
  const [y2, m2, d2] = on.split("-").map(Number);
  return y2 - y1 - (m2 < m1 || (m2 === m1 && d2 < d1) ? 1 : 0);
}

// ---- Corporate tournaments: companies register a team, the fee is per team ----
export const TOURNAMENT_KINDS = ["open", "corporate"] as const;
export type TournamentKind = (typeof TOURNAMENT_KINDS)[number];
export const TOURNAMENT_KIND_LABELS: Record<TournamentKind, string> = { open: "Open (player auction)", corporate: "Corporate (company teams)" };
export const TEAM_SIZE = { min: 1, max: 30 };
export const TEAM_LIMITS = { companyName: 120, teamName: 80, contactName: 100, employeeId: 40 };
// One team form carries 3 files per player. Photos are shrunk in the browser; this keeps the
// whole upload under the server limit in next.config.ts.
export const MAX_TEAM_UPLOAD_BYTES = 38 * 1024 * 1024;
// Field names of the team form. Player fields are numbered from 0: p0_name, p0_aadhaar...
export const teamField = (i: number, key: string) => `p${i}_${key}`;
export const TEAM_FILE_FIELDS = ["aadhaar", "idCard", "photo"] as const;

// ---- Player auctions (open tournaments). Purses and bids are in points. ----
export const points = (n: number) => `${n.toLocaleString("en-IN")} pts`;
export const AUCTION_LIMITS = { teamName: 60, ownerName: 100, maxPoints: 10_000_000, maxTeams: 30 };
export const NEW_PLAYER = "new"; // chosen instead of a player's id to add someone who hasn't registered

// ---- Start: an exact date, or a week of a month when the date isn't fixed yet ----
export const START_WEEKS = [1, 2, 3, 4] as const;
export const weekLabel = (w: number) => `${["1st", "2nd", "3rd", "4th"][w - 1] ?? `${w}th`} week`;
// SQL for a tournament's first day: the exact date, else the first day of its week.
export const startSql = (t: string) => `coalesce(${t}.starts_on, ${t}.start_month + (${t}.start_week - 1) * 7)`;
// Its last day: the end date, else the exact start, else the last day of its week.
export const endSql = (t: string) => `coalesce(${t}.ends_on, ${t}.starts_on, ${t}.start_month + (${t}.start_week - 1) * 7 + 6)`;
// Week of the month a day falls in (days 22 onwards count as the 4th week).
export const weekOfMonth = (day: number) => Math.min(4, Math.ceil(day / 7));

// A search for a registration number: "12" or "#12" gives 12, anything else null.
export function regNoQuery(q: string): number | null {
  const m = q.trim().match(/^#?\s*(\d{1,5})$/);
  return m ? Number(m[1]) : null;
}
