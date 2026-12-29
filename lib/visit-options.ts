// Shared by the browser and the server: what the visitor counts cover.
import { PRODUCT_PAGES } from "./product-pages";

// visit: someone arrives at the site. view: a page is opened. The others are taps on links.
export const HIT_EVENTS = ["visit", "view", "quote", "whatsapp", "call"] as const;
export type HitEvent = (typeof HIT_EVENTS)[number];
export const isHitEvent = (v: unknown): v is HitEvent => (HIT_EVENTS as readonly unknown[]).includes(v);

const PATHS = new Set([
  "/", "/products", "/designs", "/delivered", "/size-guide", "/tournaments", "/about", "/privacy", "/shipping", "/returns", "/terms",
  ...PRODUCT_PAGES.map((p) => `/products/${p.slug}`),
]);

// The page to count a visit under, or null for pages that aren't counted (private bill links, sign-in, unknown addresses).
export function countedPath(path: string): string | null {
  if (path.startsWith("/tournaments/")) return "/tournaments";
  return PATHS.has(path) ? path : null;
}
