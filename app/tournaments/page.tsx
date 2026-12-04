import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { rupees } from "@/lib/format";
import { dateRange, feeUnit, getTournaments, type Tournament } from "@/lib/tournaments";
import StatusBadge from "./StatusBadge";

export const metadata: Metadata = {
  title: "Our Tournaments: Prostyle Sports Wear",
  description: "Cricket tournaments organised by Prostyle Sports Wear. See what's coming up and register online.",
};

export default function TournamentsPage() {
  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6">
      <p className="text-xs font-bold uppercase tracking-[0.3em] text-accent-ink">Prostyle Sports Wear</p>
      <h1 className="mt-2 text-3xl font-black uppercase italic tracking-tight sm:text-4xl">Our tournaments</h1>
      <p className="mt-2 max-w-3xl text-foreground/70">
        Cricket tournaments we organise. Pick a tournament to see the details, pay the entry fee by UPI and register
        online.
      </p>
      <Suspense fallback={<p className="mt-10 text-sm text-foreground/60">Loading tournaments…</p>}>
        <TournamentList />
      </Suspense>
    </main>
  );
}

async function TournamentList() {
  const tournaments = await getTournaments();
  if (tournaments.length === 0) {
    return (
      <p className="mt-10 rounded-xl border border-foreground/10 px-4 py-12 text-center text-foreground/60">
        No tournaments announced yet. Check back soon!
      </p>
    );
  }
  return (
    <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {tournaments.map((t) => (
        <li key={t.id}>
          <TournamentCard t={t} />
        </li>
      ))}
    </ul>
  );
}

function TournamentCard({ t }: { t: Tournament }) {
  return (
    <Link
      href={`/tournaments/${t.id}`}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-foreground/10 bg-background shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg"
    >
      <div className="relative aspect-video bg-neutral-900">
        {t.bannerUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- uploaded banner served from /files
          <img src={t.bannerUrl} alt="" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
        ) : (
          <div className="flex h-full items-center justify-center text-4xl font-black uppercase italic text-gold-light">Cricket</div>
        )}
        <StatusBadge t={t} className="absolute left-3 top-3 shadow" />
        {t.kind === "corporate" && (
          <span className="absolute right-3 top-3 rounded-full bg-gold-soft px-3 py-1 text-xs font-bold uppercase tracking-wider text-gold-dark shadow">Corporate</span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h2 className="text-xl font-black uppercase italic tracking-tight">{t.name}</h2>
        <p className="mt-1 text-sm font-semibold text-accent-ink">{dateRange(t.startsOn, t.endsOn)}</p>
        {t.venue && <p className="mt-1 text-sm text-foreground/70">{t.venue}</p>}
        <div className="mt-auto flex items-center justify-between pt-4 text-sm">
          <span>
            Entry: <span className="font-bold">{t.entryFee > 0 ? `${rupees(t.entryFee)} / ${feeUnit(t)}` : "Free"}</span>
          </span>
          <span className="font-bold text-accent-ink group-hover:underline">{t.canRegister ? "Register →" : "Details →"}</span>
        </div>
      </div>
    </Link>
  );
}
