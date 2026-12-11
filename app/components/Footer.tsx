import Link from "next/link";
import type { ReactNode } from "react";
import { FACEBOOK_URL, FACTORY_ADDRESS, INSTAGRAM_URL } from "@/lib/contact";
import ContactDetails from "./ContactDetails";
import Logo from "./Logo";

// "#" marks a page that doesn't exist yet (Shipping, Returns, Terms).
const COLUMNS: { title: string; links: { label: string; href: string }[] }[] = [
  {
    title: "Explore",
    links: [
      { label: "Products", href: "/products" },
      { label: "Designs", href: "/designs" },
      { label: "Size Guide", href: "/size-guide" },
      { label: "Tournaments", href: "/tournaments" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About Us", href: "/about" },
      { label: "FAQ", href: "/#faq" },
      { label: "Get a Quote", href: "/#enquire" },
    ],
  },
  {
    title: "Policies",
    links: [
      { label: "Shipping", href: "#" },
      { label: "Returns", href: "#" },
      { label: "Privacy Policy", href: "/privacy" },
      { label: "Terms of Service", href: "#" },
    ],
  },
];

const SOCIALS: { label: string; href: string; icon: ReactNode }[] = [
  {
    label: "Instagram",
    href: INSTAGRAM_URL,
    icon: (
      <>
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.5" cy="6.5" r="0.75" fill="currentColor" />
      </>
    ),
  },
  {
    label: "Facebook",
    href: FACEBOOK_URL,
    icon: <path d="M15 3h-2.5A3.5 3.5 0 0 0 9 6.5V9H7v3.5h2V21h3.5v-8.5H15l.5-3.5h-3V7a1 1 0 0 1 1-1H15z" />,
  },
];

export default function Footer() {
  return (
    <footer className="print:hidden border-t-2 border-gold bg-white text-neutral-900">
      <div className="mx-auto grid max-w-7xl gap-12 px-4 py-14 sm:px-6 lg:grid-cols-[1.3fr_2fr]">
        <div>
          <Logo className="h-12 w-auto sm:h-14" />
          <p className="mt-5 max-w-sm text-sm leading-relaxed text-neutral-600">
            Custom sublimation sportswear and school uniforms, designed, printed and stitched in our own factory in
            Bengaluru.
          </p>
          <ContactDetails className="mt-6" />
          <address className="mt-4 max-w-sm text-sm not-italic leading-relaxed text-neutral-600">
            {FACTORY_ADDRESS[0]} {FACTORY_ADDRESS[1]}
          </address>
          <ul className="mt-6 flex gap-3">
            {SOCIALS.map((s) => (
              <li key={s.label}>
                <a
                  href={s.href}
                  aria-label={`Prostyle on ${s.label}`}
                  {...(s.href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-neutral-300 text-neutral-600 transition-colors hover:border-gold hover:bg-gold hover:text-black"
                >
                  <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    {s.icon}
                  </svg>
                </a>
              </li>
            ))}
          </ul>
        </div>

        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
          {COLUMNS.map((col) => (
            <div key={col.title}>
              <h3 className="text-sm font-bold text-neutral-900">{col.title}</h3>
              <ul className="mt-4 space-y-3">
                {col.links.map((l) => (
                  <li key={l.label}>
                    <Link href={l.href} className="text-sm text-neutral-600 transition-colors hover:text-gold-dark">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-neutral-950">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-5 text-xs text-neutral-400 sm:flex-row sm:px-6">
          <p>&copy; 2026 Prostyle Sports Wear. All rights reserved.</p>
          <p>Made in Bengaluru, India</p>
        </div>
      </div>
    </footer>
  );
}
