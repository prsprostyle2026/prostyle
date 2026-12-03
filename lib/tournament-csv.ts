import "server-only";
import { csvResponse } from "./csv";
import { REG_STATUS_LABELS } from "./tournament-options";
import type { Registration, Tournament } from "./tournaments";

// The tournament's registrations as a CSV download (staff and tournament users).
export function registrationsCsv(t: Tournament, regs: Registration[]) {
  const jersey = t.jerseyEnabled;
  const rows: (string | number)[][] = [
    [
      "#", "Player name", "Player type", "Batting", "Bowling", "Date of birth", "Age", "City / area", "Current / previous team",
      "Achievements", ...(jersey ? ["Jersey size", "Name on jersey", "Jersey number"] : []), "Mobile", "Email", "UTR", "Payment screenshot",
      "Status", "Note", "Registered (IST)", "Checked by",
    ],
    ...regs.map((r, i) => [
      i + 1, r.playerName, r.playerRole, r.battingStyle, r.bowlingStyle, r.dateOfBirth ?? "", r.age ?? "", r.city, r.previousTeam,
      r.achievements, ...(jersey ? [r.jerseySize, r.jerseyName, r.jerseyNumber] : []), r.phone, r.email, r.paymentRef,
      r.paymentProofUrl ? "Uploaded" : "", REG_STATUS_LABELS[r.status], r.statusNote, r.createdAt, r.updatedBy ?? "",
    ]),
  ];
  return csvResponse(rows, `${t.name.replace(/[^\w-]+/g, "_")}_registrations.csv`);
}
