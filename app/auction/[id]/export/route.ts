import { auctionUser, getAuctionState } from "@/lib/auction";
import { csvResponse } from "@/lib/csv";

// GET /auction/<id>/export: every team's squad with prices, then unsold players, as a CSV file.
export async function GET(_req: Request, ctx: RouteContext<"/auction/[id]/export">) {
  const { id } = await ctx.params;
  if (!(await auctionUser(id))) return new Response("Not found", { status: 404 });
  const s = await getAuctionState(id);
  if (!s) return new Response("Not found", { status: 404 });
  const rows: (string | number)[][] = [["Team", "Owner", "Player", "Player type", "Batting", "Bowling", "Price (points)"]];
  for (const t of s.teams) {
    const squad = s.players.filter((p) => p.status === "sold" && p.teamId === t.id).sort((a, b) => (a.soldAt ?? "").localeCompare(b.soldAt ?? ""));
    for (const p of squad) rows.push([t.name, t.ownerName, p.name, p.role, p.batting, p.bowling, p.price ?? ""]);
    rows.push([t.name, t.ownerName, `Total: ${squad.length} players`, "", "", "Left: " + t.purseLeft, t.spent]);
  }
  for (const p of s.players.filter((p) => p.status !== "sold")) {
    rows.push([p.status === "unsold" ? "Unsold" : "Not auctioned", "", p.name, p.role, p.batting, p.bowling, ""]);
  }
  return csvResponse(rows, `${s.tournamentName.replace(/[^\w-]+/g, "_")}_auction.csv`);
}
