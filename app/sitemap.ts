import type { MetadataRoute } from "next";
import { PRODUCT_PAGES } from "@/lib/product-pages";
import { SITE_URL } from "@/lib/site";

// sitemap.xml: the public pages, for search engines. Tournament pages are found through /tournaments.
const PAGES: { path: string; priority: number; changeFrequency: "weekly" | "monthly" | "yearly" }[] = [
  { path: "", priority: 1, changeFrequency: "weekly" },
  { path: "/products", priority: 0.9, changeFrequency: "monthly" },
  ...PRODUCT_PAGES.map((p) => ({ path: `/products/${p.slug}`, priority: 0.8, changeFrequency: "monthly" as const })),
  { path: "/designs", priority: 0.8, changeFrequency: "monthly" },
  { path: "/delivered", priority: 0.7, changeFrequency: "weekly" },
  { path: "/size-guide", priority: 0.6, changeFrequency: "yearly" },
  { path: "/tournaments", priority: 0.7, changeFrequency: "weekly" },
  { path: "/about", priority: 0.6, changeFrequency: "yearly" },
  { path: "/privacy", priority: 0.2, changeFrequency: "yearly" },
  { path: "/shipping", priority: 0.3, changeFrequency: "yearly" },
  { path: "/returns", priority: 0.3, changeFrequency: "yearly" },
  { path: "/terms", priority: 0.2, changeFrequency: "yearly" },
];

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map((p) => ({ url: `${SITE_URL}${p.path}`, priority: p.priority, changeFrequency: p.changeFrequency }));
}
