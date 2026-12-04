import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { rupees } from "@/lib/format";
import { feeUnit, getTournaments, shortDate, whenLabel, type Tournament } from "@/lib/tournaments";
import StatusBadge from "./StatusBadge";
import { Icon } from "./ui";

export const metadata: Metadata = {
  title: "Our Tournaments: Prostyle Sports Wear",
  description: "Cricket tournaments organised by Prostyle Sports Wear. See what's coming up and register online.",
};

export default function TournamentsPage() {
  return (
    <main className="flex-1">
      <section className="relative overflow-hidden bg-neutral-950 text-white">
        <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(212,161,42,0.28),transparent_60%)]" />
        <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20">
          <p className="text-xs font-bold uppercase tracking-[0.3em] text-gold-light">Prostyle Sports Wear presents</p>
          <h1 className="mt-3 text-4xl font-black uppercase italic tracking-tight sm:text-6xl">Our tournaments</h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/75 sm:text-lg">
            Open player-auction leagues and corporate team championships. Pick a tournament, pay the entry fee by UPI and register online in a few minutes.
          </p>
          <ul className="mt-8 flex flex-wrap gap-x-8 gap-y-3 text-sm text-white/80">
            {["Online registration", "UPI payment", "Verified players"].map((x) => (
              <li key={x} className="flex items-center gap-2">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-gold text-neutral-950">
                  <Icon name="check" className="h-3.5 w-3.5" />
                </span>
                {x}
              </li>
            ))}
          </ul>
        </div>
      </section>
      <div className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6">
        <Suspense fallback={<p className="text-sm text-foreground/60">Loading tournaments…</p>}>
          <TournamentList />
        </Suspense>
      </div>
    </main>
  );
}

async function TournamentList() {
  const tournaments = await getTournaments();
  if (tournaments.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-foreground/20 px-4 py-16 text-center">
        <Icon name="trophy" className="mx-auto h-10 w-10 text-accent-ink" />
        <p className="mt-3 text-lg font-bold">No tournaments announced yet</p>
        <p className="mt-1 text-foreground/60">Check back soon for the next season.</p>
      </div>
    );
  }
  const upcoming = tournaments.filter((t) => !t.finished);
  const past = tournaments.filter((t) => t.finished);
  return (
    <div className="space-y-14">
      {upcoming.length > 0 && <Group title="Upcoming" count={upcoming.length} list={upcoming} />}
      {past.length > 0 && <Group title="Completed" count={past.length} list={past} muted />}
    </div>
  );
}

function Group({ title, count, list, muted }: { title: string; count: number; list: Tournament[]; muted?: boolean }) {
  return (
    <section>
      <div className="mb-6 flex items-baseline gap-3">
        <h2 className="text-2xl font-black tracking-tight">{title}</h2>
        <span className="text-sm font-semibold text-foreground/50">{count}</span>
      </div>
      <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((t) => (
          <li key={t.id} className={muted ? "opacity-80" : ""}>
            <TournamentCard t={t} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function TournamentCard({ t }: { t: Tournament }) {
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
        <h3 className="text-lg font-black uppercase italic leading-tight tracking-tight">{t.name}</h3>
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
