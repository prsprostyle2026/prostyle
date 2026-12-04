import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { rupees } from "@/lib/format";
import { feeUnit, getTournament, shortDate, whenLabel } from "@/lib/tournaments";
import StatusBadge from "../StatusBadge";
import { Fact, Icon } from "../ui";
import RegisterForm from "./RegisterForm";
import TeamRegisterForm from "./TeamRegisterForm";

export async function generateMetadata({ params }: PageProps<"/tournaments/[id]">): Promise<Metadata> {
  const t = await getTournament((await params).id);
  if (!t) return { title: "Tournament: Prostyle Sports Wear" };
  const description = `${whenLabel(t)}${t.venue ? ` at ${t.venue}` : ""}. Register online.`;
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
  const feeText = t.entryFee > 0 ? `${rupees(t.entryFee)} per ${feeUnit(t)}` : "Free entry";
  const steps = corporate
    ? ["Pay the team entry fee by UPI", "Enter the team and contact details", "Add every player with Aadhaar, company ID and photo", "We verify and confirm by phone"]
    : ["Pay the entry fee by UPI", "Fill in the player and cricket profile", "Upload Aadhaar and a photo", "We verify and add you to the auction"];

  return (
    <main className="flex-1">
      <section className="relative overflow-hidden bg-neutral-950 text-white">
        {t.bannerUrl && (
          // eslint-disable-next-line @next/next/no-img-element -- blurred backdrop of the uploaded banner
          <img src={t.bannerUrl} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full scale-110 object-cover opacity-25 blur-2xl" />
        )}
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-b from-neutral-950/40 via-neutral-950/70 to-neutral-950" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 py-10 sm:px-6 sm:py-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,32rem)]">
          <div>
            <Link href="/tournaments" className="inline-flex items-center gap-1.5 text-sm font-semibold text-white/70 hover:text-gold-light">
              <Icon name="back" className="h-4 w-4" /> All tournaments
            </Link>
            <div className="mt-5 flex flex-wrap gap-2">
              <StatusBadge t={t} />
              <span className="inline-flex items-center rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-gold-light ring-1 ring-white/15">
                {corporate ? "Corporate championship" : "Player auction league"}
              </span>
            </div>
            <h1 className="mt-4 text-4xl font-black uppercase italic leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">{t.name}</h1>
            <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/85">
              <li className="flex items-center gap-2"><Icon name="calendar" className="h-4 w-4 text-gold-light" />{whenLabel(t)}</li>
              {t.venue && <li className="flex items-center gap-2"><Icon name="pin" className="h-4 w-4 text-gold-light" />{t.venue}</li>}
              <li className="flex items-center gap-2"><Icon name="ticket" className="h-4 w-4 text-gold-light" />{feeText}</li>
            </ul>
            {t.canRegister && (
              <a
                href="#register"
                className="mt-8 inline-flex items-center gap-2 rounded-lg bg-accent px-6 py-3 text-sm font-black uppercase tracking-wider text-accent-foreground shadow-lg shadow-accent/20 hover:bg-accent-hover"
              >
                {corporate ? "Register your team" : "Register now"} <Icon name="arrow" className="h-4 w-4" />
              </a>
            )}
          </div>
          {t.bannerUrl && (
            // eslint-disable-next-line @next/next/no-img-element -- uploaded banner served from /files
            <img src={t.bannerUrl} alt={`${t.name} poster`} className="max-h-[60vh] w-full rounded-2xl object-contain shadow-2xl ring-1 ring-white/10" />
          )}
        </div>
      </section>

      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,38rem)] lg:gap-12">
        <div className="space-y-6 lg:sticky lg:top-24 lg:self-start">
          <section className="rounded-2xl border border-foreground/10 p-5 shadow-sm sm:p-6">
            <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-foreground/60">Key details</h2>
            <dl className="mt-5 grid gap-5 sm:grid-cols-2">
              <Fact icon="calendar" label="When">{whenLabel(t)}</Fact>
              <Fact icon="clock" label="Register by">{shortDate(t.registerBy ?? t.firstDay)}</Fact>
              <Fact icon="ticket" label="Entry fee">{feeText}</Fact>
              {t.venue && <Fact icon="pin" label="Venue">{t.venue}</Fact>}
              {corporate && (
                <Fact icon="users" label="Team size">
                  {t.teamMinPlayers === t.teamMaxPlayers ? t.teamMinPlayers : `${t.teamMinPlayers} to ${t.teamMaxPlayers}`} players
                </Fact>
              )}
              <Fact icon={corporate ? "building" : "gavel"} label="Format">{corporate ? "Company teams" : "Player auction"}</Fact>
            </dl>
          </section>
          {t.description && (
            <section className="rounded-2xl border border-foreground/10 p-5 shadow-sm sm:p-6">
              <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-foreground/60">About the tournament</h2>
              <p className="mt-3 whitespace-pre-line leading-relaxed text-foreground/85">{t.description}</p>
            </section>
          )}
          <section className="rounded-2xl bg-neutral-950 p-5 text-white sm:p-6">
            <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-gold-light">How registration works</h2>
            <ol className="mt-4 space-y-3">
              {steps.map((x, i) => (
                <li key={x} className="flex items-start gap-3 text-sm text-white/85">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gold text-xs font-black text-neutral-950">{i + 1}</span>
                  <span className="pt-0.5">{x}</span>
                </li>
              ))}
            </ol>
            <p className="mt-4 flex items-start gap-2 border-t border-white/10 pt-4 text-xs text-white/60">
              <Icon name="shield" className="h-4 w-4 shrink-0 text-gold-light" />
              Documents are used only for verification and are seen only by Prostyle staff.
            </p>
          </section>
        </div>

        <section id="register" aria-labelledby="register-heading" className="scroll-mt-28">
          <h2 id="register-heading" className="text-2xl font-black uppercase italic tracking-tight sm:text-3xl">
            {corporate ? "Register your team" : "Register a player"}
          </h2>
          {t.canRegister ? (
            <>
              <p className="mb-5 mt-1 text-sm text-foreground/60">
                {corporate ? "One form per company team, with all its players." : "One form per player."} Fields marked{" "}
                <span className="text-danger">*</span> are required.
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
            <div className="mt-4 rounded-2xl border border-dashed border-foreground/20 px-4 py-12 text-center">
              <Icon name={t.finished ? "trophy" : "clock"} className="mx-auto h-10 w-10 text-accent-ink" />
              <p className="mt-3 font-bold">{t.finished ? "This tournament has finished" : "Registrations are closed"}</p>
              <p className="mt-1 text-sm text-foreground/60">
                {t.finished ? "Thank you to everyone who played!" : "Follow our tournaments page for the next one."}
              </p>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
