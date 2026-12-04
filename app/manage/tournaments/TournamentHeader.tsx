import type { ReactNode } from "react";
import { rupees } from "@/lib/format";
import { feeUnit, whenLabel, type Tournament } from "@/lib/tournaments";
import StatusBadge from "../../tournaments/StatusBadge";
import { Icon } from "../../tournaments/ui";

// Poster, name, key facts and badges at the top of a tournament's staff and organiser pages.
export default function TournamentHeader({ t, eyebrow, children }: { t: Tournament; eyebrow?: string; children?: ReactNode }) {
  const corporate = t.kind === "corporate";
  return (
    <header className="mt-3 overflow-hidden rounded-2xl border border-foreground/10 bg-neutral-950 text-white shadow-sm">
      <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:p-6">
        <div className="h-24 w-40 shrink-0 overflow-hidden rounded-xl bg-neutral-800 ring-1 ring-white/10">
          {t.bannerUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- uploaded banner
            <img src={t.bannerUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full items-center justify-center text-gold-light">
              <Icon name="trophy" className="h-9 w-9" />
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-gold-light">
            {eyebrow ?? (corporate ? "Corporate championship" : "Player auction league")}
          </p>
          <h1 className="mt-1 truncate text-2xl font-black uppercase italic tracking-tight sm:text-3xl">{t.name}</h1>
          <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-white/75">
            <li className="flex items-center gap-1.5"><Icon name="calendar" className="h-4 w-4 text-gold-light" />{whenLabel(t)}</li>
            {t.venue && <li className="flex items-center gap-1.5"><Icon name="pin" className="h-4 w-4 text-gold-light" />{t.venue}</li>}
            <li className="flex items-center gap-1.5">
              <Icon name="ticket" className="h-4 w-4 text-gold-light" />
              {t.entryFee > 0 ? `${rupees(t.entryFee)} per ${feeUnit(t)}` : "Free entry"}
            </li>
          </ul>
          <div className="mt-3 flex flex-wrap gap-2">
            <StatusBadge t={t} />
            {!t.published && <span className="rounded-full bg-danger px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white">Hidden</span>}
          </div>
        </div>
      </div>
      {children && <div className="flex flex-wrap gap-2 border-t border-white/10 bg-white/[0.03] px-5 py-3 sm:px-6">{children}</div>}
    </header>
  );
}
