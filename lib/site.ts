// The public address of the website, e.g. https://prostylesportswear.in, set as SITE_URL in .env.local.
// Used for links in search results and share previews (sitemap, robots.txt, WhatsApp/Facebook previews).
// Read at build time, so rebuild after changing it.
export const SITE_URL = (process.env.SITE_URL || "http://localhost:3000").replace(/\/+$/, "");
