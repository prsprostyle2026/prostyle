import { requireUser } from "@/lib/auth";
import { registrationsCsv } from "@/lib/tournament-csv";
import { getRegistrations, getTeams, getTournament } from "@/lib/tournaments";

// GET /manage/tournaments/<id>/export: the tournament's registrations as a CSV file.
export async function GET(_req: Request, ctx: RouteContext<"/manage/tournaments/[id]/export">) {
  await requireUser();
  const { id } = await ctx.params;
  const t = await getTournament(id, { includeHidden: true });
  if (!t) return new Response("Not found", { status: 404 });
  return registrationsCsv(t, await getRegistrations(id), await getTeams(id));
}
