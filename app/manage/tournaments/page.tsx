import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { rupees } from "@/lib/format";
import { feeUnit, getTournaments, whenLabel } from "@/lib/tournaments";
import StaffBar from "../../components/StaffBar";
import StatTiles from "../../components/StatTiles";
import StatusBadge from "../../tournaments/StatusBadge";
import { Icon, PageTitle, btn } from "../../tournaments/ui";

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

  const live = tournaments.filter((t) => !t.finished);
  const open = tournaments.filter((t) => t.canRegister).length;
  const players = tournaments.reduce((n, t) => n + t.registered, 0);

  return (
    <>
      <StaffBar user={user} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        <PageTitle
          eyebrow="Events"
          title="Tournaments"
          actions={
            <>
              <Link href="/tournaments" className={btn.outline}>Public page</Link>
              <Link href="/manage/tournaments/new" className={btn.primary}>+ New tournament</Link>
            </>
          }
        >
          Create tournaments, check registrations and run player auctions.
        </PageTitle>

        {sp.deleted === "1" && (
          <p role="status" className="mt-4 rounded-xl border border-green-600/30 bg-green-600/10 p-3 text-sm font-semibold">
            Tournament deleted.
          </p>
        )}

        <StatTiles
          tiles={[
            { label: "Upcoming", value: live.length },
            { label: "Taking registrations", value: open, strong: open > 0 },
            { label: "Players registered", value: players },
            { label: "Completed", value: tournaments.length - live.length },
          ]}
        />

        {tournaments.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-foreground/20 px-4 py-14 text-center">
            <Icon name="trophy" className="mx-auto h-10 w-10 text-accent-ink" />
            <p className="mt-3 font-bold">No tournaments yet</p>
            <p className="mt-1 text-sm text-foreground/60">Create the first one to open registrations.</p>
          </div>
        ) : (
          <ul className="mt-6 space-y-3">
            {tournaments.map((t) => (
              <li key={t.id} className={`group flex flex-col overflow-hidden rounded-2xl border border-foreground/10 bg-background shadow-sm transition hover:border-accent/50 hover:shadow-md sm:flex-row ${t.finished ? "opacity-75" : ""}`}>
                <Link href={`/manage/tournaments/${t.id}`} className="flex min-w-0 flex-1 items-center gap-4 p-3">
                  <div className="h-20 w-32 shrink-0 overflow-hidden rounded-xl bg-neutral-900">
                    {t.bannerUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element -- uploaded banner
                      <img src={t.bannerUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full items-center justify-center text-gold-light"><Icon name="trophy" className="h-7 w-7" /></div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <p className="truncate text-base font-bold group-hover:text-accent-ink">{t.name}</p>
                    <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-foreground/65">
                      <span className="flex items-center gap-1.5"><Icon name="calendar" className="h-4 w-4" />{whenLabel(t)}</span>
                      {t.venue && <span className="flex items-center gap-1.5"><Icon name="pin" className="h-4 w-4" />{t.venue}</span>}
                      <span className="flex items-center gap-1.5"><Icon name="ticket" className="h-4 w-4" />{t.entryFee > 0 ? `${rupees(t.entryFee)} / ${feeUnit(t)}` : "Free"}</span>
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      <StatusBadge t={t} />
                      <span className="rounded-full bg-foreground/5 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-foreground/70">
                        {t.kind === "corporate" ? "Corporate" : "Auction league"}
                      </span>
                      {!t.published && <span className="rounded-full bg-danger/10 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-danger">Hidden</span>}
                    </div>
                  </div>
                </Link>
                <div className="flex shrink-0 items-stretch gap-2 border-t border-foreground/10 p-3 sm:border-l sm:border-t-0">
                  <Link
                    href={`/manage/tournaments/${t.id}/players`}
                    title="See the list of registered players"
                    className="flex min-w-20 flex-col items-center justify-center rounded-xl bg-foreground/[0.04] px-3 py-2 text-center hover:bg-accent/15"
                  >
                    <span className="text-xl font-black leading-none tabular-nums">{t.kind === "corporate" ? t.teams : t.registered}</span>
                    <span className="mt-1 text-[11px] font-semibold uppercase tracking-wider text-foreground/60">{t.kind === "corporate" ? "teams" : "players"}</span>
                  </Link>
                  <Link href={`/manage/tournaments/${t.id}?edit=1#edit`} className={`${btn.outline} flex-1 sm:flex-none`}>Edit</Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
