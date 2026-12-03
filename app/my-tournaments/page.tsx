import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { requireTournamentUser } from "@/lib/auth";
import { getAllowedTournamentIds } from "@/lib/tournament-users";
import { dateRange, getTournaments } from "@/lib/tournaments";
import StaffBar from "../components/StaffBar";
import StatusBadge from "../tournaments/StatusBadge";

export const metadata: Metadata = {
  title: "My tournaments: Prostyle Sports Wear",
  robots: { index: false, follow: false },
};

export default function MyTournamentsPage() {
  return (
    <Suspense fallback={<p className="p-8 text-center text-sm text-foreground/60">Loading…</p>}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const user = await requireTournamentUser();
  const allowed = new Set(await getAllowedTournamentIds(user.id));
  const tournaments = (await getTournaments({ includeHidden: true })).filter((t) => allowed.has(t.id));
  // Most organisers have one tournament: go straight to it.
  if (tournaments.length === 1) redirect(`/my-tournaments/${tournaments[0].id}`);

  return (
    <>
      <StaffBar user={user.username} variant="tournament" />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
        <h1 className="text-2xl font-black uppercase italic tracking-tight">My tournaments</h1>
        <p className="mt-1 text-sm text-foreground/60">Tournaments you can see the registered players of.</p>
        {tournaments.length === 0 ? (
          <p className="mt-6 rounded-xl border border-foreground/10 px-4 py-10 text-center text-sm text-foreground/60">
            You haven&apos;t been given any tournaments yet. Ask Prostyle staff to add you.
          </p>
        ) : (
          <ul className="mt-6 divide-y divide-foreground/10 rounded-xl border border-foreground/10">
            {tournaments.map((t) => (
              <li key={t.id}>
                <Link href={`/my-tournaments/${t.id}`} className="flex items-center gap-4 px-4 py-3 hover:bg-foreground/3">
                  <div className="h-14 w-24 shrink-0 overflow-hidden rounded-md bg-neutral-900">
                    {t.bannerUrl && (
                      // eslint-disable-next-line @next/next/no-img-element -- uploaded banner
                      <img src={t.bannerUrl} alt="" className="h-full w-full object-cover" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold">{t.name}</p>
                    <p className="text-sm text-foreground/60">
                      {dateRange(t.startsOn, t.endsOn)}
                      {t.venue && ` · ${t.venue}`}
                    </p>
                  </div>
                  <div className="hidden sm:block">
                    <StatusBadge t={t} />
                  </div>
                  <div className="shrink-0 text-center">
                    <span className="block text-lg font-black leading-none tabular-nums">{t.registered}</span>
                    <span className="text-xs text-foreground/60">players</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
