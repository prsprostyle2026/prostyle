import type { Metadata } from "next";
import { Suspense } from "react";
import { getTournaments, type Tournament } from "@/lib/tournaments";
import TournamentCard from "./TournamentCard";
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
          <p className="text-sm font-semibold text-gold-light">Prostyle Sports Wear presents</p>
          <h1 className="mt-3 text-4xl font-black tracking-tight sm:text-6xl">Our tournaments</h1>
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
