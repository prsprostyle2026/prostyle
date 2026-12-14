import "server-only";
import { cache } from "react";
import { query } from "./db";

// Garments delivered before billing moved into this app.
export const DELIVERED_BEFORE_APP = 10000;

// The home page's "garments delivered" figure: DELIVERED_BEFORE_APP plus every item quantity on
// Invoices and Customer Bills that are not voided. Quotations and proformas don't count (a converted
// quotation is counted once, through the invoice or bill made from it).
// cache() runs the query once per request even though the figure appears twice on the page.
export const getDeliveredCount = cache(async (): Promise<number> => {
  try {
    const { rows } = await query<{ total: string }>(
      `SELECT COALESCE(SUM((i->>'qty')::numeric), 0) AS total
         FROM bills b, jsonb_array_elements(b.items) i
        WHERE b.doc_type IN ('Invoice', 'Customer Bill')
          AND b.voided_at IS NULL
          AND jsonb_typeof(i->'qty') = 'number'`,
    );
    return DELIVERED_BEFORE_APP + Math.floor(Number(rows[0]?.total ?? 0));
  } catch (err) {
    // The public home page must still load if the database is down: show the base figure.
    console.error("Could not count delivered garments:", err);
    return DELIVERED_BEFORE_APP;
  }
});

// "10,601+": Indian digit grouping (lakhs from 1,00,000 up).
export function formatDelivered(n: number): string {
  return `${n.toLocaleString("en-IN")}+`;
}
