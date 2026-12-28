import { getAuctionState, publicState, teamForBidKey } from "@/lib/auction";

// GET /bid/<key>/state: the auction for an owner bidding from their phone.
export async function GET(_req: Request, ctx: RouteContext<"/bid/[key]/state">) {
  const { key } = await ctx.params;
  const team = await teamForBidKey(key);
  const s = team?.open ? await getAuctionState(team.tournamentId) : null;
  if (!s) return new Response("Not found", { status: 404 });
  return Response.json(publicState(s), { headers: { "Cache-Control": "no-store" } });
}
