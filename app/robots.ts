import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";
import { STAFF_PREFIXES } from "@/lib/staff-paths";

// robots.txt: the public pages are open to search engines; staff pages, sign-in and uploaded files are not.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [...STAFF_PREFIXES, "/login", "/files/"], // each entry also covers everything under it
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
