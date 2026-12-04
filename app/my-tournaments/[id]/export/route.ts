import { requireTournamentUser } from "@/lib/auth";
import { registrationsCsv } from "@/lib/tournament-csv";
import { canSeeTournament } from "@/lib/tournament-users";
import { getRegistrations, getTeams, getTournament } from "@/lib/tournaments";

// GET /my-tournaments/<id>/export: registrations CSV for a tournament this login was given.
export async function GET(_req: Request, ctx: RouteContext<"/my-tournaments/[id]/export">) {
  const user = await requireTournamentUser();
  const { id } = await ctx.params;
  if (!(await canSeeTournament(user.id, id))) return new Response("Not found", { status: 404 });
  const t = await getTournament(id, { includeHidden: true });
  if (!t) return new Response("Not found", { status: 404 });
  return registrationsCsv(t, await getRegistrations(id), await getTeams(id));
}
