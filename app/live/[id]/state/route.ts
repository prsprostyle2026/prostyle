import { getPublicAuction } from "@/lib/auction";

// GET /live/<id>/state: the auction for the public live page. Not found unless the organiser has switched it on.
export async function GET(_req: Request, ctx: RouteContext<"/live/[id]/state">) {
  const { id } = await ctx.params;
  const s = await getPublicAuction(id);
  if (!s) return new Response("Not found", { status: 404 });
  return Response.json(s, { headers: { "Cache-Control": "no-store" } });
}
