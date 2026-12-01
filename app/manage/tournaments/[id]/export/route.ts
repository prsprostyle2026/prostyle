import { requireUser } from "@/lib/auth";
import { csvResponse } from "@/lib/csv";
import { REG_STATUS_LABELS } from "@/lib/tournament-options";
import { getRegistrations, getTournament } from "@/lib/tournaments";

// GET /manage/tournaments/<id>/export: the tournament's registrations as a CSV file.
export async function GET(_req: Request, ctx: RouteContext<"/manage/tournaments/[id]/export">) {
  await requireUser();
  const { id } = await ctx.params;
  const t = await getTournament(id, { includeHidden: true });
  if (!t) return new Response("Not found", { status: 404 });
  const regs = await getRegistrations(id);
  const rows: (string | number)[][] = [
    [
      "#", "Player name", "Player type", "Batting", "Bowling", "Date of birth", "Age", "City / area", "Current / previous team",
      "Achievements", "Jersey size", "Name on jersey", "Jersey number", "Mobile", "Email", "UTR", "Status", "Note", "Registered (IST)", "Checked by",
    ],
    ...regs.map((r, i) => [
      i + 1, r.playerName, r.playerRole, r.battingStyle, r.bowlingStyle, r.dateOfBirth ?? "", r.age ?? "", r.city, r.previousTeam,
      r.achievements, r.jerseySize, r.jerseyName, r.jerseyNumber, r.phone, r.email, r.paymentRef, REG_STATUS_LABELS[r.status],
      r.statusNote, r.createdAt, r.updatedBy ?? "",
    ]),
  ];
  return csvResponse(rows, `${t.name.replace(/[^\w-]+/g, "_")}_registrations.csv`);
}
