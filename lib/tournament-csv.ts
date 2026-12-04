import "server-only";
import { csvResponse } from "./csv";
import { REG_STATUS_LABELS } from "./tournament-options";
import type { Registration, Team, Tournament } from "./tournaments";

// The tournament's registrations as a CSV download (staff and tournament users). Corporate
// tournaments get one row per player with the team's details alongside.
export function registrationsCsv(t: Tournament, regs: Registration[], teams: Team[] = []) {
  const jersey = t.jerseyEnabled;
  const jerseyHead = jersey ? ["Jersey size", "Name on jersey", "Jersey number"] : [];
  const jerseyCells = (r: Registration) => (jersey ? [r.jerseySize, r.jerseyName, r.jerseyNumber] : []);
  const file = `${t.name.replace(/[^\w-]+/g, "_")}_registrations.csv`;

  if (t.kind === "corporate") {
    const byId = new Map(teams.map((tm, i) => [tm.id, { tm, n: i + 1 }]));
    const rows: (string | number)[][] = [
      [
        "#", "Team #", "Team", "Company", "Captain", "Player name", "Employee ID", "Player type", "Batting", "Bowling", ...jerseyHead, "Mobile",
        "Contact person", "Contact mobile", "Contact email", "UTR", "Payment screenshot", "Team status", "Note", "Registered (IST)", "Checked by",
      ],
      ...regs.map((r, i) => {
        const team = r.teamId ? byId.get(r.teamId) : undefined;
        const tm = team?.tm;
        return [
          i + 1, team?.n ?? "", r.teamName, r.companyName, r.isCaptain ? "Yes" : "", r.playerName, r.employeeId, r.playerRole, r.battingStyle,
          r.bowlingStyle, ...jerseyCells(r), r.phone, tm?.contactName ?? "", tm?.contactPhone ?? "", tm?.contactEmail ?? "", tm?.paymentRef ?? "",
          tm?.paymentProofUrl ? "Uploaded" : "", tm ? REG_STATUS_LABELS[tm.status] : REG_STATUS_LABELS[r.status], tm?.statusNote ?? r.statusNote,
          tm?.createdAt ?? r.createdAt, tm?.updatedBy ?? r.updatedBy ?? "",
        ];
      }),
    ];
    return csvResponse(rows, file);
  }

  const rows: (string | number)[][] = [
    [
      "Reg no", "Player name", "Player type", "Batting", "Bowling", "Date of birth", "Age", "City / area", "Current / previous team",
      "Achievements", ...jerseyHead, "Mobile", "Email", "UTR", "Payment screenshot",
      "Status", "Note", "Registered (IST)", "Checked by",
    ],
    ...regs.map((r, i) => [
      r.regNo ?? i + 1, r.playerName, r.playerRole, r.battingStyle, r.bowlingStyle, r.dateOfBirth ?? "", r.age ?? "", r.city, r.previousTeam,
      r.achievements, ...jerseyCells(r), r.phone, r.email, r.paymentRef,
      r.paymentProofUrl ? "Uploaded" : "", REG_STATUS_LABELS[r.status], r.statusNote, r.createdAt, r.updatedBy ?? "",
    ]),
  ];
  return csvResponse(rows, file);
}
