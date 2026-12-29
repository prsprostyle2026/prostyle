import "server-only";
import { query } from "./db";
import type { HitEvent } from "./visit-options";

const TODAY = "(now() AT TIME ZONE 'Asia/Kolkata')::date";

export async function countHit(event: HitEvent, path: string) {
  await query(
    `INSERT INTO site_counts (day, event, path, n) VALUES (${TODAY}, $1, $2, 1)
     ON CONFLICT (day, event, path) DO UPDATE SET n = site_counts.n + 1`,
    [event, path],
  );
}

export type DayCounts = { day: string; visit: number; view: number; quote: number; whatsapp: number; call: number; enquiries: number };
export type PageCounts = { path: string; view: number; quote: number; whatsapp: number; call: number };

const sums = (events: HitEvent[]) => events.map((e) => `COALESCE(sum(c.n) FILTER (WHERE c.event = '${e}'), 0)::int AS "${e}"`).join(", ");

// The last `days` days, today included: one row per day (newest first), and one per page (most opened first).
export async function getVisitReport(days: number) {
  const [byDay, byPage] = await Promise.all([
    query<DayCounts>(
      `SELECT to_char(d.day, 'Dy DD Mon') AS day, ${sums(["visit", "view", "quote", "whatsapp", "call"])},
              (SELECT count(*)::int FROM enquiries e WHERE (e.created_at AT TIME ZONE 'Asia/Kolkata')::date = d.day) AS enquiries
       FROM (SELECT ${TODAY} - i AS day FROM generate_series(0, $1::int - 1) i) d
       LEFT JOIN site_counts c ON c.day = d.day
       GROUP BY d.day ORDER BY d.day DESC`,
      [days],
    ),
    query<PageCounts>(
      `SELECT c.path, ${sums(["view", "quote", "whatsapp", "call"])}
       FROM site_counts c WHERE c.day > ${TODAY} - $1::int
       GROUP BY c.path ORDER BY "view" DESC, c.path`,
      [days],
    ),
  ]);
  return { byDay: byDay.rows, byPage: byPage.rows };
}
