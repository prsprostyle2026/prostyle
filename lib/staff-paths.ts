// Staff-only sections of the site. They have their own top bar instead of the public header and footer,
// and search engines are asked not to crawl them (app/robots.ts).
export const STAFF_PREFIXES = ["/bill", "/customers", "/enquiries", "/manage", "/payments", "/reports", "/staff", "/account", "/my-tournaments", "/my-designs", "/auction"];

export const isStaffPath = (path: string) =>
  STAFF_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`) || (p === "/bill" && path.startsWith("/bills")));
