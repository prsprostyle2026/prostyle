import { auctionUser, getAuctionState } from "@/lib/auction";

// GET /auction/<id>/state: the live auction as JSON, polled by the big screen.
export async function GET(_req: Request, ctx: RouteContext<"/auction/[id]/state">) {
  const { id } = await ctx.params;
  if (!(await auctionUser(id))) return new Response("Not found", { status: 404 });
  const s = await getAuctionState(id);
  if (!s) return new Response("Not found", { status: 404 });
  return Response.json(s, { headers: { "Cache-Control": "no-store" } });
}
