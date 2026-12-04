// Small shared pieces for the tournament pages (public and staff): icons, fact rows and step cards.
import type { ReactNode } from "react";

const paths = {
  calendar: "M8 2v3M16 2v3M3.5 9h17M5 4.5h14A1.5 1.5 0 0 1 20.5 6v13a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19V6A1.5 1.5 0 0 1 5 4.5Z",
  pin: "M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Zm0-9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z",
  ticket: "M3.5 8V6.5A1.5 1.5 0 0 1 5 5h14a1.5 1.5 0 0 1 1.5 1.5V8a2.5 2.5 0 0 0 0 5v1.5A1.5 1.5 0 0 1 19 16H5a1.5 1.5 0 0 1-1.5-1.5V13a2.5 2.5 0 0 0 0-5ZM14 5v11",
  clock: "M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z",
  users: "M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM21 19v-1a4 4 0 0 0-3-3.9M15.5 4.1a3 3 0 0 1 0 5.8",
  building: "M4 21V5a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v16M15 9h4a1 1 0 0 1 1 1v11M3 21h18M8 8h3M8 12h3M8 16h3",
  shield: "M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6l7-3Zm-3 9 2 2 4-4",
  check: "M5 12.5 10 17l9-10",
  arrow: "M5 12h14M13 6l6 6-6 6",
  back: "M19 12H5M11 6l-6 6 6 6",
  trophy: "M8 4h8v5a4 4 0 0 1-8 0V4ZM8 6H4.5v1.5A3.5 3.5 0 0 0 8 11M16 6h3.5v1.5A3.5 3.5 0 0 1 16 11M12 13v4M8.5 20.5h7M10 17h4l.5 3.5h-5L10 17Z",
  gavel: "M14 4l6 6M11 7l6 6M12.5 5.5l-4 4 6 6 4-4M10.5 11.5 4 18l2 2 6.5-6.5M3 21h8",
} as const;

export type IconName = keyof typeof paths;

export function Icon({ name, className = "h-5 w-5" }: { name: IconName; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d={paths[name]} />
    </svg>
  );
}

// One key fact: an icon in a gold tile, a small label and the value.
export function Fact({ icon, label, children }: { icon: IconName; label: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent-ink">
        <Icon name={icon} />
      </span>
      <div className="min-w-0">
        <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-foreground/55">{label}</dt>
        <dd className="mt-0.5 font-semibold leading-snug">{children}</dd>
      </div>
    </div>
  );
}

// A numbered step of a form: "1  Pay the entry fee".
export function Step({ n, title, hint, children, tone = "plain" }: { n: number | string; title: string; hint?: ReactNode; children: ReactNode; tone?: "plain" | "gold" }) {
  return (
    <section
      className={`rounded-2xl border p-4 sm:p-5 ${tone === "gold" ? "border-gold/40 bg-gold-soft text-neutral-900" : "border-foreground/10 bg-background shadow-sm"}`}
    >
      <header className="mb-4 flex items-start gap-3">
        <span
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-black ${
            tone === "gold" ? "bg-neutral-900 text-gold-light" : "bg-foreground text-background"
          }`}
        >
          {n}
        </span>
        <div>
          <h3 className="text-base font-bold leading-7">{title}</h3>
          {hint && <p className={`text-xs ${tone === "gold" ? "text-neutral-600" : "text-foreground/60"}`}>{hint}</p>}
        </div>
      </header>
      {children}
    </section>
  );
}

// Page title block used across the staff tournament pages.
export function PageTitle({ eyebrow, title, children, actions }: { eyebrow?: string; title: string; children?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 border-b border-foreground/10 pb-5">
      <div className="min-w-0">
        {eyebrow && <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-accent-ink">{eyebrow}</p>}
        <h1 className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">{title}</h1>
        {children && <div className="mt-1.5 text-sm text-foreground/60">{children}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export const btn = {
  primary: "inline-flex items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-bold text-accent-foreground shadow-sm transition hover:bg-accent-hover disabled:opacity-60",
  dark: "inline-flex items-center justify-center gap-2 rounded-lg bg-foreground px-4 py-2.5 text-sm font-bold text-background shadow-sm transition hover:opacity-90",
  onDark: "inline-flex items-center justify-center gap-2 rounded-lg border border-white/20 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/10",
  outline: "inline-flex items-center justify-center gap-2 rounded-lg border border-foreground/15 bg-background px-4 py-2.5 text-sm font-semibold transition hover:bg-foreground/5",
};
