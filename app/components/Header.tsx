"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { CONTACT_EMAIL, CONTACT_PHONES, displayPhone, telHref } from "@/lib/contact";
import Logo from "./Logo";

// The page with the full product catalogue (fabrics, sizes and options for every product).
const CATALOGUE = "/products";

const NAV_LINKS = [
  { label: "Products", href: CATALOGUE },
  { label: "Designs", href: "/designs" },
  { label: "Size Guide", href: "/size-guide" },
  { label: "Tournaments", href: "/tournaments" },
  { label: "About", href: "/about" },
];

const QUOTE_HREF = "/#enquire";
const PHONE = CONTACT_PHONES[0];

// Public site header. White bar (the logo is made for a light background) with gold accents.
// Colours are fixed so it looks the same in light and dark mode.
export default function Header() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const isActive = (href: string) => {
    const path = href.split("#")[0];
    return pathname === path || pathname.startsWith(`${path}/`);
  };

  return (
    <header className="print:hidden sticky top-0 z-50 bg-white text-neutral-900 shadow-[0_1px_0_0_rgba(0,0,0,0.06)]">
      {/* Contact strip */}
      <div className="bg-neutral-950 text-[12px] text-neutral-300">
        <div className="mx-auto flex h-9 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <p className="truncate">
            <span className="font-semibold text-gold-light">Wholesale sportswear manufacturer</span>
            <span className="hidden sm:inline"> &middot; Made in Bengaluru</span>
          </p>
          <div className="flex shrink-0 items-center gap-5">
            <a href={telHref(PHONE)} className="inline-flex items-center gap-1.5 hover:text-white">
              <PhoneIcon className="h-3.5 w-3.5 text-gold-light" />
              +91 {displayPhone(PHONE)}
            </a>
            <a href={`mailto:${CONTACT_EMAIL}`} className="hidden items-center gap-1.5 hover:text-white md:inline-flex">
              <MailIcon className="h-3.5 w-3.5 text-gold-light" />
              {CONTACT_EMAIL}
            </a>
          </div>
        </div>
      </div>

      {/* Main bar */}
      <div className="border-b border-neutral-200">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 px-4 sm:h-[72px] sm:px-6">
          <Logo className="h-9 w-auto sm:h-11" />

          <nav aria-label="Main" className="hidden lg:block">
            <ul className="flex items-center gap-1">
              {NAV_LINKS.map((link) => {
                const active = isActive(link.href);
                return (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      aria-current={active ? "page" : undefined}
                      className={`rounded-md px-3.5 py-2 text-[15px] font-semibold transition-colors hover:bg-neutral-100 hover:text-black ${
                        active ? "text-black underline decoration-gold decoration-2 underline-offset-[10px]" : "text-neutral-600"
                      }`}
                    >
                      {link.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href={QUOTE_HREF}
              className="hidden rounded-md bg-gold px-5 py-2.5 text-sm font-bold text-black shadow-sm transition-colors hover:bg-gold-light sm:inline-block"
            >
              Get a quote
            </Link>
            <a
              href={telHref(PHONE)}
              aria-label={`Call +91 ${displayPhone(PHONE)}`}
              className="inline-flex h-11 w-11 items-center justify-center rounded-md text-neutral-900 hover:bg-neutral-100 max-[359px]:hidden sm:hidden"
            >
              <PhoneIcon className="h-5 w-5" />
            </a>
            <button
              type="button"
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
              aria-controls="mobile-menu"
              aria-label={open ? "Close menu" : "Open menu"}
              className="inline-flex h-11 w-11 items-center justify-center rounded-md text-neutral-900 hover:bg-neutral-100 lg:hidden"
            >
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
                {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
              </svg>
            </button>
          </div>
        </div>
      </div>

      {open && (
        <nav id="mobile-menu" aria-label="Mobile" className="border-b border-neutral-200 bg-white lg:hidden">
          <ul className="mx-auto flex max-w-7xl flex-col px-4 py-2 sm:px-6">
            {NAV_LINKS.map((link) => (
              <li key={link.label}>
                <Link
                  href={link.href}
                  onClick={() => setOpen(false)}
                  aria-current={isActive(link.href) ? "page" : undefined}
                  className={`block border-b border-neutral-100 py-3 text-[15px] font-semibold hover:text-gold-dark ${
                    isActive(link.href) ? "text-gold-dark" : "text-neutral-800"
                  }`}
                >
                  {link.label}
                </Link>
              </li>
            ))}
            <li className="py-3">
              <Link
                href={QUOTE_HREF}
                onClick={() => setOpen(false)}
                className="block rounded-md bg-gold py-3 text-center text-sm font-bold text-black"
              >
                Get a quote
              </Link>
            </li>
          </ul>
        </nav>
      )}
    </header>
  );
}

function PhoneIcon({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />
    </svg>
  );
}

function MailIcon({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M3 7l9 6 9-6" />
    </svg>
  );
}
