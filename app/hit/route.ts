import { getSessionUser } from "@/lib/auth";
import { countHit } from "@/lib/visits";
import { countedPath, isHitEvent } from "@/lib/visit-options";

const BOT_RE = /bot|crawl|spider|slurp|preview|headlesschrome|lighthouse|facebookexternalhit/i;

// POST /hit: adds one to a visitor count (app/components/VisitCounter.tsx). Only the day, the page and
// what was tapped are kept. Always answers the same, so it can't be used to find anything out.
export async function POST(req: Request) {
  const done = new Response(null, { status: 204 });
  const site = req.headers.get("sec-fetch-site");
  if ((site && site !== "same-origin") || BOT_RE.test(req.headers.get("user-agent") ?? "")) return done;
  if (Number(req.headers.get("content-length") ?? 0) > 300) return done;
  try {
    const { event, path } = JSON.parse((await req.text()).slice(0, 300)) ?? {};
    const page = countedPath(String(path));
    if (!isHitEvent(event) || !page) return done;
    if (await getSessionUser()) return done; // our own staff aren't visitors
    await countHit(event, page);
  } catch (err) {
    if (!(err instanceof SyntaxError)) console.warn("Could not count a visit:", err);
  }
  return done;
}
