import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { rupees } from "@/lib/format";
import { dateRange, feeUnit, getTournament, shortDate } from "@/lib/tournaments";
import StatusBadge from "../StatusBadge";
import RegisterForm from "./RegisterForm";
import TeamRegisterForm from "./TeamRegisterForm";

export async function generateMetadata({ params }: PageProps<"/tournaments/[id]">): Promise<Metadata> {
  const t = await getTournament((await params).id);
  if (!t) return { title: "Tournament: Prostyle Sports Wear" };
  const description = `${dateRange(t.startsOn, t.endsOn)}${t.venue ? ` at ${t.venue}` : ""}. Register online.`;
  return {
    title: `${t.name}: Prostyle Sports Wear`,
    description,
    openGraph: { title: t.name, description, images: t.bannerUrl ? [t.bannerUrl] : undefined },
  };
}

export default function TournamentPage({ params }: PageProps<"/tournaments/[id]">) {
  return (
    <Suspense fallback={<p className="p-8 text-center text-sm text-foreground/60">Loading…</p>}>
      <TournamentContent params={params} />
    </Suspense>
  );
}

async function TournamentContent({ params }: { params: PageProps<"/tournaments/[id]">["params"] }) {
  const t = await getTournament((await params).id);
  if (!t) notFound();
  const corporate = t.kind === "corporate";

  return (
    <main className="flex-1">
      <section className="relative bg-neutral-950 text-white">
        {t.bannerUrl && (
          // eslint-disable-next-line @next/next/no-img-element -- uploaded banner served from /files
          <img src={t.bannerUrl} alt={`${t.name} poster`} className="mx-auto max-h-[70vh] w-full max-w-5xl object-contain" />
        )}
      </section>

      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-10 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,36rem)]">
        <div>
          <Link href="/tournaments" className="text-sm font-semibold text-foreground/60 hover:text-accent-ink">
            ← All tournaments
          </Link>
          <div className="mt-3 flex flex-wrap gap-2">
            <StatusBadge t={t} />
            {corporate && <span className="inline-block rounded-full bg-gold-soft px-3 py-1 text-xs font-bold uppercase tracking-wider text-gold-dark">Corporate</span>}
          </div>
          <h1 className="mt-3 text-3xl font-black uppercase italic tracking-tight sm:text-4xl">{t.name}</h1>
          <dl className="mt-6 grid gap-4 text-sm sm:grid-cols-2">
            <Detail label="Dates">{dateRange(t.startsOn, t.endsOn)}</Detail>
            {t.venue && <Detail label="Venue">{t.venue}</Detail>}
            <Detail label="Entry fee">{t.entryFee > 0 ? `${rupees(t.entryFee)} per ${feeUnit(t)}` : "Free"}</Detail>
            {corporate && (
              <Detail label="Team size">{t.teamMinPlayers === t.teamMaxPlayers ? t.teamMinPlayers : `${t.teamMinPlayers} to ${t.teamMaxPlayers}`} players</Detail>
            )}
            <Detail label="Register by">{shortDate(t.registerBy ?? t.startsOn)}</Detail>
          </dl>
          {t.description && <p className="mt-6 whitespace-pre-line leading-relaxed text-foreground/80">{t.description}</p>}
        </div>

        <section id="register" aria-labelledby="register-heading" className="scroll-mt-28">
          <h2 id="register-heading" className="text-2xl font-black uppercase italic tracking-tight">{corporate ? "Register your team" : "Register a player"}</h2>
          {t.canRegister ? (
            <>
              <p className="mt-1 mb-4 text-sm text-foreground/60">
                {corporate ? "One form per company team, with all its players." : "One form per player."} Fields marked * are required.
              </p>
              {corporate ? (
                <TeamRegisterForm
                  tournamentId={t.id}
                  tournamentName={t.name}
                  entryFee={t.entryFee}
                  upiId={t.upiId}
                  upiQrUrl={t.upiQrUrl}
                  jerseyEnabled={t.jerseyEnabled}
                  minPlayers={t.teamMinPlayers}
                  maxPlayers={t.teamMaxPlayers}
                />
              ) : (
                <RegisterForm tournamentId={t.id} tournamentName={t.name} entryFee={t.entryFee} upiId={t.upiId} upiQrUrl={t.upiQrUrl} jerseyEnabled={t.jerseyEnabled} />
              )}
            </>
          ) : (
            <p className="mt-4 rounded-xl border border-foreground/10 px-4 py-8 text-center text-foreground/70">
              {t.finished ? "This tournament has finished. Thank you to everyone who played!" : "Registrations for this tournament are closed."}
            </p>
          )}
        </section>
      </div>
    </main>
  );
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-foreground/10 px-4 py-3">
      <dt className="text-xs font-semibold uppercase tracking-wider text-accent-ink">{label}</dt>
      <dd className="mt-1 font-semibold">{children}</dd>
    </div>
  );
}
