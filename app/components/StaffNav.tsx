"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import type { UserRole } from "@/lib/auth";
import Logo from "./Logo";

// No room for this one in the row on wide screens: it is also linked from the Enquiries page.
const VISITORS_HREF = "/reports/visitors";
const STAFF_LINKS = [
  { href: "/bill", label: "Create bill" },
  { href: "/bills", label: "Bills" },
  { href: "/customers", label: "Customers" },
  { href: "/enquiries", label: "Enquiries" },
  { href: "/manage/tournaments", label: "Tournaments" },
  { href: "/manage/designs", label: "Designs" },
  { href: "/reports/gst", label: "GST report" },
  { href: "/reports/received", label: "Received by" },
  { href: "/reports/signups", label: "Sign-ups" },
  { href: VISITORS_HREF, label: "Visitors" },
  { href: "/staff", label: "Staff" },
  { href: "/account/password", label: "Change password" },
];
const ACCOUNT_HREF = "/account/password";
// Tournament users (organisers) only get their own tournaments and their password.
const TOURNAMENT_LINKS = [
  { href: "/my-tournaments", label: "My tournaments" },
  { href: ACCOUNT_HREF, label: "Change password" },
];
// Designers only get their own designs and their password.
const DESIGNER_LINKS = [
  { href: "/my-designs", label: "My designs" },
  { href: ACCOUNT_HREF, label: "Change password" },
];
const MENUS: Record<UserRole, { links: { href: string; label: string }[]; home: string; homeLabel: string }> = {
  staff: { links: STAFF_LINKS, home: "/bills", homeLabel: "Prostyle staff home" },
  tournament: { links: TOURNAMENT_LINKS, home: "/my-tournaments", homeLabel: "My tournaments" },
  designer: { links: DESIGNER_LINKS, home: "/my-designs", homeLabel: "My designs" },
};

// Staff top bar. Wide screens: links in a row. Phones: a ☰ button opens the menu.
export default function StaffNav({
  user,
  logout,
  variant = "staff",
}: {
  user: string;
  logout: () => Promise<void>;
  variant?: UserRole;
}) {
  const pathname = usePathname();
  const { links: LINKS, home, homeLabel } = MENUS[variant];
  const [open, setOpen] = useState(false);
  const current = LINKS.find((l) => isActive(pathname, l.href));

  return (
    <header className="sticky top-0 z-50 border-b-2 border-gold bg-white text-neutral-900 shadow-sm print:hidden">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center gap-3 px-4 sm:px-6">
        <Logo
          href={home}
          label={homeLabel} className="h-8 w-auto sm:h-10" />

        {/* Phones: show where you are next to the logo */}
        <span className="min-w-0 truncate border-l border-neutral-200 pl-3 text-sm font-semibold text-neutral-600 xl:hidden">{current?.label}</span>

        <nav aria-label="Staff" className="ml-2 hidden xl:block">
          <ul className="flex">
            {LINKS.filter((l) => l.href !== ACCOUNT_HREF && l.href !== VISITORS_HREF).map((link) => (
              <li key={link.href}>
                <NavLink href={link.href} active={isActive(pathname, link.href)}>
                  {link.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="ml-auto hidden items-center gap-3 text-sm xl:flex">
          {/* Wide screens: the username opens Change password (no room for its own link). */}
          <Link
            href={ACCOUNT_HREF}
            title={`Signed in as ${user}. Change password`}
            aria-current={isActive(pathname, ACCOUNT_HREF) ? "page" : undefined}
            className={`whitespace-nowrap rounded-md px-2 py-1 text-neutral-500 hover:bg-neutral-100 ${isActive(pathname, ACCOUNT_HREF) ? "bg-gold-soft" : ""}`}
          >
            <span className="block max-w-28 truncate font-semibold text-neutral-900">{user}</span>
          </Link>
          <form action={logout}>
            <button type="submit" className="whitespace-nowrap rounded-md border border-neutral-300 px-3 py-1.5 text-xs font-semibold hover:bg-neutral-100">
              Sign out
            </button>
          </form>
        </div>

        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls="staff-menu"
          aria-label={open ? "Close menu" : "Open menu"}
          className="ml-auto inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md hover:bg-neutral-100 xl:hidden"
        >
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
            {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>
      </div>

      {open && (
        <nav id="staff-menu" aria-label="Staff" className="border-t border-neutral-200 bg-white xl:hidden">
          <ul className="mx-auto flex max-w-7xl flex-col px-4 py-2">
            {LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  onClick={() => setOpen(false)}
                  aria-current={isActive(pathname, link.href) ? "page" : undefined}
                  className={`block rounded-md px-3 py-3 text-base font-semibold ${
                    isActive(pathname, link.href) ? "bg-gold-soft text-gold-dark" : "text-neutral-800 hover:bg-neutral-100"
                  }`}
                >
                  {link.label}
                </Link>
              </li>
            ))}
            <li className="mt-2 flex items-center justify-between gap-3 border-t border-neutral-200 px-3 pb-2 pt-4 text-sm">
              <span className="text-neutral-500">
                Signed in as <span className="font-semibold text-neutral-900">{user}</span>
              </span>
              <form action={logout}>
                <button type="submit" className="rounded-md border border-neutral-300 px-4 py-2 text-sm font-semibold hover:bg-neutral-100">
                  Sign out
                </button>
              </form>
            </li>
          </ul>
        </nav>
      )}
    </header>
  );
}

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavLink({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`block whitespace-nowrap rounded-md px-1.5 py-1.5 2xl:px-2 text-sm font-semibold ${
        active ? "bg-gold-soft text-gold-dark" : "text-neutral-700 hover:bg-neutral-100 hover:text-black"
      }`}
    >
      {children}
    </Link>
  );
}
