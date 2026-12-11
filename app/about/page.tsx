import type { Metadata } from "next";
import Link from "next/link";
import { BUYERS } from "@/lib/catalog";
import { CONTACT_PHONES, FACTORY_ADDRESS, telHref } from "@/lib/contact";
import ContactDetails from "../components/ContactDetails";

export const metadata: Metadata = {
  title: "About Us: Prostyle Sports Wear, Bengaluru",
  description:
    "Prostyle Sports Wear designs, prints and stitches custom sublimation sportswear and school uniforms in-house in Bengaluru, for teams, schools, companies and resellers.",
};

const PROCESS = [
  { title: "Design", text: "Our designers turn your logo, colours and ideas into a digital mock-up you approve before anything is printed." },
  { title: "Sublimation printing", text: "Your design is printed and heat-pressed into the fabric, so colour becomes part of the fibre instead of sitting on top." },
  { title: "Cutting & stitching", text: "Panels are cut and stitched by our own tailoring team, in the size mix you send us." },
  { title: "Quality check & dispatch", text: "Every piece is checked for print, stitching and size, then packed and delivered to your door." },
];

const VALUES = [
  {
    title: "Made under one roof",
    text: "Design, printing, cutting and stitching all happen in our Bengaluru factory. No middlemen means closer quality control and factory-direct prices.",
  },
  {
    title: "Colour that lasts",
    text: "Sublimation has no ink layer to crack, peel or fade. Unlimited colours and all-over designs cost the same as a plain one, and still look new after a season of washes.",
  },
  {
    title: "Fabric for the job",
    text: "From breathable mesh for football and kabaddi to dot-knit cricket jerseys, stretch lycra and classic cotton school uniforms, we help you pick what suits your sport, climate and budget.",
  },
  {
    title: "Every player counts",
    text: "Names, numbers and sponsor logos come at no extra cost, and sizes run from kids to 4XL, so the whole squad is covered in one order.",
  },
];

// Public "About us" page: who Prostyle is, how we make our kit, and who we work with.
export default function AboutPage() {
  return (
    <main className="flex-1">
      {/* Hero */}
      <section className="relative overflow-hidden bg-neutral-950 text-white">
        <div aria-hidden className="pointer-events-none absolute -left-32 -top-32 h-128 w-lg rounded-full bg-gold/25 blur-3xl" />
        <div className="relative mx-auto max-w-4xl px-4 py-16 sm:px-6 sm:py-24">
          <p className="text-xs font-bold uppercase tracking-[0.3em] text-gold-light">About Prostyle</p>
          <h1 className="mt-4 text-4xl font-black uppercase italic leading-[1.05] tracking-tight sm:text-6xl">
            Kit that makes your team <span className="text-gold-light">look like a team</span>
          </h1>
          <p className="mt-6 max-w-2xl text-base text-neutral-300 sm:text-lg">
            Prostyle Sports Wear is a Bengaluru manufacturer of custom sublimation sportswear and school uniforms. We
            design, print and stitch everything in our own factory, and supply it wholesale to teams, schools, companies
            and resellers.
          </p>
        </div>
      </section>

      {/* Story */}
      <section aria-labelledby="story-heading" className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
        <p className="text-xs font-bold uppercase tracking-[0.3em] text-accent-ink">Who we are</p>
        <h2 id="story-heading" className="mt-2 text-3xl font-black uppercase italic tracking-tight sm:text-4xl">
          Built for the game, made in Bengaluru
        </h2>
        <div className="mt-6 space-y-4 text-foreground/80 sm:text-lg">
          <p>
            Prostyle started with a simple belief: every team, whether it&apos;s a weekend cricket side, a school house or
            a company league, deserves kit that looks professional, feels good to play in and lasts beyond the first
            season.
          </p>
          <p>
            That&apos;s why we chose sublimation. Instead of printing on top of the fabric, the design becomes part of it.
            Bold colours, gradients, patterns, names and numbers all come out sharp, never crack or peel, and stay
            breathable because there&apos;s no heavy ink layer.
          </p>
          <p>
            And because we do it all ourselves, from the first mock-up to the final stitch, we can offer factory-direct
            wholesale prices, keep a close eye on quality, and work with you directly on every order.
          </p>
        </div>
      </section>

      {/* Values */}
      <section aria-labelledby="values-heading" className="border-y-2 border-gold bg-gold-soft text-neutral-900">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <h2 id="values-heading" className="text-3xl font-black uppercase italic tracking-tight sm:text-4xl">
            Why teams choose us
          </h2>
          <ul className="mt-10 grid gap-8 sm:grid-cols-2">
            {VALUES.map((v) => (
              <li key={v.title}>
                <p className="font-bold uppercase tracking-wide text-gold-dark">{v.title}</p>
                <p className="mt-2 text-neutral-700">{v.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Process */}
      <section aria-labelledby="process-heading" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <p className="text-xs font-bold uppercase tracking-[0.3em] text-accent-ink">From idea to match day</p>
        <h2 id="process-heading" className="mt-2 text-3xl font-black uppercase italic tracking-tight sm:text-4xl">
          How we make your kit
        </h2>
        <ol className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {PROCESS.map((s, i) => (
            <li key={s.title} className="rounded-2xl border border-foreground/10 p-5">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-accent text-lg font-black text-accent-foreground">
                {i + 1}
              </span>
              <p className="mt-4 font-bold">{s.title}</p>
              <p className="mt-1 text-sm text-foreground/70">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Who we work with + tournaments */}
      <section aria-labelledby="buyers-heading" className="bg-neutral-950 text-white">
        <div className="mx-auto grid max-w-7xl gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2">
          <div>
            <h2 id="buyers-heading" className="text-xs font-bold uppercase tracking-[0.3em] text-gold-light">Who we work with</h2>
            <p className="mt-4 text-neutral-300">
              From a single team&apos;s jerseys to uniforms for a whole school, we handle orders for:
            </p>
            <ul className="mt-6 flex flex-wrap gap-3">
              {BUYERS.map((b) => (
                <li key={b} className="rounded-full border border-gold/50 px-4 py-2 text-sm font-semibold">{b}</li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="text-xs font-bold uppercase tracking-[0.3em] text-gold-light">More than a manufacturer</h2>
            <p className="mt-4 text-neutral-300">
              We love the game as much as the kit. Prostyle organises cricket tournaments for players and teams, with
              online registration and live auctions, so the community we dress also gets more chances to play.
            </p>
            <Link
              href="/tournaments"
              className="mt-6 inline-block -skew-x-12 rounded-md bg-gold px-6 py-3 text-sm font-bold uppercase tracking-wider text-black transition-colors hover:bg-gold-light"
            >
              <span className="inline-block skew-x-12">See our tournaments</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Contact */}
      <section aria-labelledby="visit-heading" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="grid gap-8 rounded-3xl border-2 border-accent/40 bg-accent/5 p-6 sm:p-10 lg:grid-cols-2">
          <div>
            <h2 id="visit-heading" className="text-3xl font-black uppercase italic tracking-tight sm:text-4xl">
              Let&apos;s make your kit
            </h2>
            <p className="mt-4 text-foreground/70">
              Tell us about your team, school or event. We&apos;ll send a design mock-up and a wholesale quote.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/home#enquire"
                className="rounded-md bg-accent px-6 py-3 text-sm font-bold uppercase tracking-wider text-accent-foreground hover:bg-accent-hover"
              >
                Get a quote
              </Link>
              <a
                href={telHref(CONTACT_PHONES[0])}
                className="rounded-md border border-accent px-6 py-3 text-sm font-bold uppercase tracking-wider text-accent-ink hover:bg-accent/10"
              >
                Call us
              </a>
            </div>
          </div>
          <div>
            <ContactDetails tone="page" />
            <div className="mt-6 text-sm">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent-ink">Factory</p>
              <address className="mt-2 not-italic text-foreground/80">
                {FACTORY_ADDRESS[0]}
                <br />
                {FACTORY_ADDRESS[1]}
              </address>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
