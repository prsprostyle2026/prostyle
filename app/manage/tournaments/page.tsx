import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { rupees } from "@/lib/format";
import { dateRange, getTournaments } from "@/lib/tournaments";
import StaffBar from "../../components/StaffBar";
import StatusBadge from "../../tournaments/StatusBadge";

export const metadata: Metadata = {
  title: "Tournaments: Prostyle Sports Wear",
  robots: { index: false, follow: false },
};

export default function ManageTournamentsPage({ searchParams }: PageProps<"/manage/tournaments">) {
  return (
    <Suspense fallback={<p className="p-8 text-center text-sm text-foreground/60">Loading…</p>}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}

async function Content({ searchParams }: { searchParams: PageProps<"/manage/tournaments">["searchParams"] }) {
  const user = await requireUser();
  const sp = await searchParams;
  const tournaments = await getTournaments({ includeHidden: true });

  return (
    <>
      <StaffBar user={user} />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-black uppercase italic tracking-tight">Tournaments</h1>
            <p className="mt-1 text-sm text-foreground/60">
              Create tournaments for the public{" "}
              <Link href="/tournaments" className="font-semibold text-accent-ink hover:underline">Our tournaments</Link>{" "}
              page and check player registrations.
            </p>
          </div>
          <Link href="/manage/tournaments/new" className="rounded-lg bg-accent px-4 py-2.5 text-sm font-bold text-accent-foreground hover:bg-accent-hover">
            + New tournament
          </Link>
        </div>

        {sp.deleted === "1" && (
          <p role="status" className="mt-4 rounded-xl border border-green-600/30 bg-green-600/10 p-3 text-sm font-semibold">
            Tournament deleted.
          </p>
        )}

        {tournaments.length === 0 ? (
          <p className="mt-6 rounded-xl border border-foreground/10 px-4 py-10 text-center text-sm text-foreground/60">
            No tournaments yet. Create the first one.
          </p>
        ) : (
          <ul className="mt-6 divide-y divide-foreground/10 rounded-xl border border-foreground/10">
            {tournaments.map((t) => (
              <li key={t.id} className="flex items-center hover:bg-foreground/3">
                <Link href={`/manage/tournaments/${t.id}`} className="flex min-w-0 flex-1 items-center gap-4 py-3 pl-4">
                  <div className="h-14 w-24 shrink-0 overflow-hidden rounded-md bg-neutral-900">
                    {t.bannerUrl && (
                      // eslint-disable-next-line @next/next/no-img-element -- uploaded banner
                      <img src={t.bannerUrl} alt="" className="h-full w-full object-cover" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold">
                      {t.name}
                      {!t.published && <span className="ml-2 rounded bg-danger/10 px-1.5 py-0.5 text-xs font-semibold text-danger">Disabled</span>}
                    </p>
                    <p className="text-sm text-foreground/60">
                      {dateRange(t.startsOn, t.endsOn)}
                      {t.venue && ` · ${t.venue}`} · {t.entryFee > 0 ? rupees(t.entryFee) : "Free"}
                      {t.kind === "corporate" && <span className="ml-2 rounded bg-gold-soft px-1.5 py-0.5 text-xs font-semibold text-gold-dark">Corporate · {t.teams} teams</span>}
                    </p>
                  </div>
                  <div className="hidden text-right sm:block">
                    <StatusBadge t={t} />
                  </div>
                </Link>
                <Link
                  href={`/manage/tournaments/${t.id}?edit=1#edit`}
                  className="hidden shrink-0 rounded-lg border border-foreground/15 px-3 py-2 text-sm font-semibold hover:bg-foreground/5 sm:block"
                >
                  Edit
                </Link>
                <Link
                  href={`/manage/tournaments/${t.id}/players`}
                  title="See the list of registered players"
                  className="mx-3 shrink-0 rounded-lg border border-foreground/15 px-3 py-2 text-center text-sm font-semibold hover:border-accent hover:bg-accent/10"
                >
                  <span className="block text-lg font-black leading-none tabular-nums">{t.registered}</span>
                  <span className="text-xs text-foreground/60">players</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
