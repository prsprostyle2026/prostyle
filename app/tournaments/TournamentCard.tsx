import Link from "next/link";
import { rupees } from "@/lib/format";
import { feeUnit, shortDate, whenLabel, type Tournament } from "@/lib/tournaments";
import StatusBadge from "./StatusBadge";
import { Icon } from "./ui";

// One tournament as a card linking to its page, on /tournaments and the home page.
export default function TournamentCard({ t }: { t: Tournament }) {
  return (
    <Link
      href={`/tournaments/${t.id}`}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-foreground/10 bg-background shadow-sm transition duration-200 hover:-translate-y-1 hover:border-accent/50 hover:shadow-xl"
    >
      <div className="relative aspect-video overflow-hidden bg-neutral-900">
        {t.bannerUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- uploaded banner served from /files
          <img src={t.bannerUrl} alt="" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
        ) : (
          <div className="flex h-full items-center justify-center bg-[radial-gradient(circle_at_30%_20%,rgba(212,161,42,0.35),transparent_60%)]">
            <Icon name="trophy" className="h-14 w-14 text-gold-light" />
          </div>
        )}
        <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/50 to-transparent" />
        <StatusBadge t={t} className="absolute left-3 top-3 shadow" />
        {t.kind === "corporate" && (
          <span className="absolute right-3 top-3 rounded-full bg-white/95 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-neutral-900 shadow">
            Corporate
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-5 p-5">
        <h3 className="text-lg font-black capitalize leading-tight tracking-tight">{t.name}</h3>
        <ul className="-mt-2 space-y-1.5 text-sm text-foreground/75">
          <li className="flex items-center gap-2">
            <Icon name="calendar" className="h-4 w-4 shrink-0 text-accent-ink" />
            <span className="font-semibold text-foreground">{whenLabel(t)}</span>
          </li>
          {t.venue && (
            <li className="flex items-center gap-2">
              <Icon name="pin" className="h-4 w-4 shrink-0 text-accent-ink" />
              <span className="truncate">{t.venue}</span>
            </li>
          )}
          <li className="flex items-center gap-2">
            <Icon name="ticket" className="h-4 w-4 shrink-0 text-accent-ink" />
            <span>{t.entryFee > 0 ? `${rupees(t.entryFee)} per ${feeUnit(t)}` : "Free entry"}</span>
          </li>
        </ul>
        <div className="mt-auto flex items-center justify-between border-t border-foreground/10 pt-4 text-sm">
          <span className="text-foreground/60">{t.canRegister ? `Register by ${shortDate(t.registerBy ?? t.firstDay)}` : t.finished ? "Completed" : "Registrations closed"}</span>
          <span className="inline-flex items-center gap-1 font-bold text-accent-ink">
            {t.canRegister ? "Register" : "Details"}
            <Icon name="arrow" className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </span>
        </div>
      </div>
    </Link>
  );
}
