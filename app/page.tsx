import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { ALL_PRODUCTS, BUYERS, CATEGORIES, FABRICS, SCHOOL_FABRICS, type Category } from "@/lib/catalog";
import { CONTACT_EMAIL, CONTACT_PHONES, FACEBOOK_URL, FACTORY_ADDRESS, INSTAGRAM_URL, displayPhone, telHref } from "@/lib/contact";
import { SITE_URL } from "@/lib/site";
import { DESIGN_IMAGE, DESIGNS } from "@/lib/designs";
import { DELIVERED_BEFORE_APP, formatDelivered, getDeliveredCount } from "@/lib/delivered";
import { getHomeDesigns, toPublicDesign } from "@/lib/recent-designs";
import { getTournaments } from "@/lib/tournaments";
import ContactDetails from "./components/ContactDetails";
import EnquiryForm from "./components/EnquiryForm";
import RecentDesigns from "./components/RecentDesigns";
import TournamentCard from "./tournaments/TournamentCard";
import { Icon } from "./tournaments/ui";

// The site home page (/).
// Short and to the point: each section links on to the full page (/products catalogue, /designs, /size-guide...).
export const metadata: Metadata = {
  title: "Prostyle Sports Wear: Custom Sublimation Sportswear & School Uniforms, Bengaluru",
  description:
    "Custom sublimation jerseys, t-shirts, polos and school uniforms, designed, printed and stitched in-house in Bengaluru. Wholesale for teams, schools, companies and resellers.",
};

// The delivered figure is counted live from invoices and bills (lib/delivered.ts); the others come from the catalogue.
const STATS: { value: React.ReactNode; label: string }[] = [
  { value: <Delivered />, label: "Garments delivered, and counting" },
  { value: `${DESIGNS.length}`, label: "Ready-made designs" },
  { value: `${FABRICS.length + SCHOOL_FABRICS.length}`, label: "Fabrics to choose from" },
  { value: "1Y–4XL", label: "Sizes, kids to adults" },
];

const WHY = [
  { icon: "shield", title: "Prints that last", text: "Sublimation dyes the design into the fabric. Unlimited colours that never crack, peel or fade." },
  { icon: "building", title: "Made under one roof", text: "Design, printing, cutting and stitching in our own Bengaluru factory, with factory-direct prices." },
  { icon: "users", title: "Every player covered", text: "Names, numbers and sponsor logos at no extra cost, in sizes from kids to 4XL." },
  { icon: "trophy", title: "Fabric for every sport", text: "Dot-knit, honeycomb, mesh, lycra, cotton and more, matched to your game and budget." },
] as const;

const STEPS = [
  { title: "Share your idea", text: "Send your logo, colours, reference images, quantity and sizes. Orders start from 5 pieces." },
  { title: "Mock-up & quote", text: "We design a digital mock-up and send a wholesale price." },
  { title: "Approve & confirm", text: "Approve the design and size list, and confirm with an advance by UPI or net banking." },
  { title: "Print, stitch, deliver", text: "We sublimate, stitch, quality-check and deliver anywhere in India, in as little as a day." },
];

const FAQS = [
  {
    q: "What is the minimum order quantity?",
    a: "Our minimum order is 5 pieces per design, so we can take on small teams and short runs as well as bulk orders.",
  },
  {
    q: "How long does production and delivery take?",
    a: "Orders are completed and dispatched within the same day to 5 days, whatever the design or fabric. We confirm the exact timeline when we send your quotation.",
  },
  {
    q: "Can I see a sample before placing a full order?",
    a: "Yes. Samples can be arranged depending on the order quantity. Please mention it in your enquiry and our team will confirm the details.",
  },
  {
    q: "Do you deliver outside Bengaluru?",
    a: "Yes. We deliver to customers across India.",
  },
  {
    q: "Will I receive a GST invoice?",
    a: "Yes. Every order is billed with a valid GST invoice, suitable for business and institutional purchases.",
  },
  {
    q: "What payment methods do you accept?",
    a: "We accept payment by UPI and net banking. Orders are confirmed with an advance once you approve the design.",
  },
  {
    q: "Can I use my own design?",
    a: `Absolutely. Share your artwork, logo or reference images, or choose from our ${DESIGNS.length} ready-made designs. Team names, player numbers and sponsor logos are included at no extra cost.`,
  },
];

// Photo at the top of each "What we make" card.
const CATEGORY_PHOTOS: Record<Category, string> = { sportswear: "/products/ps-cj.jpg", school: "/products/su-ht.jpg" };

// Business details for search engines (shown in Google results and Maps).
const BUSINESS_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "LocalBusiness",
  name: "Prostyle Sports Wear",
  description: "Custom sublimation sportswear and school uniforms, made in Bengaluru and supplied wholesale across India.",
  url: SITE_URL,
  logo: `${SITE_URL}/logo.png`,
  image: `${SITE_URL}/products/ps-cj.jpg`,
  email: CONTACT_EMAIL,
  telephone: CONTACT_PHONES.map((n) => `+91${n}`),
  address: {
    "@type": "PostalAddress",
    streetAddress: "CN 83/131, Ground Floor, Ramnaikanahalli, Kathriguppe Road, Opp. Banashankari Bricks",
    addressLocality: "Bengaluru",
    addressRegion: "Karnataka",
    postalCode: "562125",
    addressCountry: "IN",
  },
  areaServed: "IN",
  sameAs: [INSTAGRAM_URL, FACEBOOK_URL].filter((u) => u.startsWith("http")),
};

const HERO_DESIGNS = [DESIGNS[0], DESIGNS[4], DESIGNS[9], DESIGNS[13]];

const primaryBtn = "inline-flex items-center gap-2 rounded-md bg-gold px-6 py-3 text-sm font-bold text-black shadow-sm transition-colors hover:bg-gold-light";
const ghostBtn = "inline-flex items-center gap-2 rounded-md border border-white/25 px-6 py-3 text-sm font-semibold text-white transition-colors hover:border-white/60 hover:bg-white/5";

export default function Home() {
  return (
    <main className="flex-1">
      <script
        type="application/ld+json"
        // JSON from our own constants; "<" is escaped so the text can't close the script tag.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(BUSINESS_JSON_LD).replace(/</g, "\\u003c") }}
      />
      {/* Hero */}
      <section className="relative overflow-hidden bg-neutral-950 text-white">
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(212,161,42,0.22),transparent_55%)]" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-2">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-gold/40 bg-gold/10 px-3 py-1 text-xs font-semibold text-gold-light">
              Sublimation sportswear &amp; school uniforms
            </p>
            <h1 className="mt-6 text-4xl font-black leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
              Designed by you. Made by <span className="text-gold-light">Prostyle.</span>
            </h1>
            <p className="mt-4 text-xl font-bold text-gold-light sm:text-2xl">Colours that never fade. Kits that never quit.</p>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-neutral-300">
              Custom jerseys, t-shirts, polos and complete school uniforms, designed, printed and stitched in our own
              factory and supplied wholesale to teams, schools, companies and resellers.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#enquire" className={primaryBtn}>
                Get a wholesale quote
                <Icon name="arrow" className="h-4 w-4" />
              </a>
              <Link href="/designs" className={ghostBtn}>
                Browse {DESIGNS.length} designs
              </Link>
            </div>
            <p className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-neutral-400">
              <span className="inline-flex items-center gap-1.5"><Icon name="check" className="h-4 w-4 text-gold-light" /><Delivered /> garments delivered</span>
              <span className="inline-flex items-center gap-1.5"><Icon name="check" className="h-4 w-4 text-gold-light" />Names &amp; numbers included</span>
              <span className="inline-flex items-center gap-1.5"><Icon name="check" className="h-4 w-4 text-gold-light" />Factory-direct prices</span>
              <span className="inline-flex items-center gap-1.5"><Icon name="check" className="h-4 w-4 text-gold-light" />Delivery across India</span>
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-4" aria-hidden>
            {HERO_DESIGNS.map((d, i) => (
              <div key={d.no} className={`overflow-hidden rounded-xl bg-white shadow-2xl ring-1 ring-white/10 ${i % 2 ? "translate-y-6" : ""}`}>
                <Image
                  src={d.src}
                  alt=""
                  width={DESIGN_IMAGE.width}
                  height={DESIGN_IMAGE.height}
                  sizes="(min-width: 1024px) 300px, 45vw"
                  priority={i < 2}
                  className="h-auto w-full"
                />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Stats */}
      <section aria-label="Prostyle in numbers" className="border-b border-foreground/10">
        <dl className="mx-auto grid max-w-7xl grid-cols-2 divide-foreground/10 px-4 sm:px-6 lg:grid-cols-4 lg:divide-x">
          {STATS.map((s) => (
            <div key={s.label} className="px-2 py-8 text-center lg:px-6">
              <dt className="sr-only">{s.label}</dt>
              <dd className="text-3xl font-black tracking-tight text-accent-ink sm:text-4xl">{s.value}</dd>
              <dd className="mt-1 text-sm text-foreground/60">{s.label}</dd>
            </div>
          ))}
        </dl>
      </section>

      <Suspense fallback={null}>
        <RecentlyDelivered />
      </Suspense>

      {/* What we make */}
      <section aria-labelledby="make-heading" className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <SectionHeading id="make-heading" kicker="What we make" title="Two ranges, one factory">
          Everything is made to order in your colours, from a single team&apos;s jerseys to a whole school&apos;s uniforms.
        </SectionHeading>
        <div className="mt-12 grid gap-6 lg:grid-cols-2">
          {CATEGORIES.map((cat) => (
            <div key={cat.key} className="flex flex-col overflow-hidden rounded-2xl border border-foreground/10 bg-background shadow-sm">
              <div className="relative aspect-[3/2] bg-neutral-900">
                <Image
                  src={CATEGORY_PHOTOS[cat.key]}
                  alt={`${cat.title} by Prostyle Sports Wear`}
                  fill
                  sizes="(min-width: 1024px) 600px, 100vw"
                  className="object-cover"
                />
              </div>
              <div className="flex flex-1 flex-col p-7 sm:p-8">
                <h3 className="text-xl font-bold">{cat.title}</h3>
                <p className="mt-2 text-foreground/70">{cat.intro}</p>
                <ul className="mt-6 grid grid-cols-2 gap-x-6 gap-y-2.5 text-sm">
                  {ALL_PRODUCTS.filter((p) => p.category === cat.key).map((p) => (
                    <li key={p.code} className="flex items-center gap-2">
                      <Icon name="check" className="h-4 w-4 shrink-0 text-accent-ink" />
                      {p.name}
                    </li>
                  ))}
                </ul>
                <Link href={`/products#${cat.key}`} className="mt-8 inline-flex items-center gap-1.5 self-start text-sm font-bold text-accent-ink hover:underline">
                  Fabrics, sizes and options
                  <Icon name="arrow" className="h-4 w-4" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Why Prostyle */}
      <section aria-labelledby="why-heading" className="bg-foreground/3">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
          <SectionHeading id="why-heading" kicker="Why Prostyle" title="Built to perform, made to last" />
          <ul className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {WHY.map((w) => (
              <li key={w.title} className="rounded-2xl border border-foreground/10 bg-background p-6">
                <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-accent/15 text-accent-ink">
                  <Icon name={w.icon} className="h-6 w-6" />
                </span>
                <p className="mt-5 font-bold">{w.title}</p>
                <p className="mt-1.5 text-sm leading-relaxed text-foreground/70">{w.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Designs */}
      <section aria-labelledby="designs-heading" className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <SectionHeading id="designs-heading" kicker="Ready-made designs" title="Pick a design, make it yours">
            Start from one of {DESIGNS.length} catalogue designs. We change the colours and add your names, numbers and
            logos.
          </SectionHeading>
          <Link href="/designs" className="inline-flex items-center gap-1.5 text-sm font-bold text-accent-ink hover:underline">
            View the full catalogue
            <Icon name="arrow" className="h-4 w-4" />
          </Link>
        </div>
        <ul className="mt-10 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {DESIGNS.slice(10, 18).map((d) => (
            <li key={d.no}>
              <Link href="/designs" className="group block overflow-hidden rounded-xl border border-foreground/10 bg-white shadow-sm transition hover:shadow-lg">
                <Image
                  src={d.src}
                  alt={`Design ${d.no}`}
                  width={DESIGN_IMAGE.width}
                  height={DESIGN_IMAGE.height}
                  sizes="(min-width: 1024px) 300px, 50vw"
                  className="h-auto w-full transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* How ordering works */}
      <section aria-labelledby="process-heading" className="border-y border-foreground/10 bg-foreground/3">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
          <SectionHeading id="process-heading" kicker="Wholesale orders" title="How ordering works" />
          <ol className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, i) => (
              <li key={s.title} className="relative">
                <span className="text-sm font-bold text-accent-ink">Step {i + 1}</span>
                <div className="mt-3 h-0.5 w-full bg-foreground/10">
                  <div className="h-full w-12 bg-gold" />
                </div>
                <p className="mt-5 text-lg font-bold">{s.title}</p>
                <p className="mt-1.5 text-sm leading-relaxed text-foreground/70">{s.text}</p>
              </li>
            ))}
          </ol>
          <p className="mt-10 text-sm text-foreground/70">
            Ordering for a whole squad?{" "}
            <Link href="/size-guide" className="font-semibold text-accent-ink hover:underline">Download the printable size guide</Link>
            , fill it in and send it with your order.
          </p>
        </div>
      </section>

      {/* Who we supply */}
      <section aria-labelledby="buyers-heading" className="mx-auto max-w-7xl px-4 py-14 text-center sm:px-6">
        <h2 id="buyers-heading" className="text-sm font-semibold text-foreground/60">Supplying kit to</h2>
        <ul className="mt-4 flex flex-wrap justify-center gap-x-8 gap-y-3 text-base font-bold text-foreground/80">
          {BUYERS.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ul>
      </section>

      {/* Tournaments */}
      <section aria-labelledby="tournaments-heading" className="bg-neutral-950 text-white">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold text-gold-light">Play with us</p>
              <h2 id="tournaments-heading" className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">
                Prostyle cricket tournaments
              </h2>
              <p className="mt-3 text-neutral-300">Open player-auction leagues and corporate championships. Register and pay online.</p>
            </div>
            <Link href="/tournaments" className={ghostBtn}>
              All tournaments
              <Icon name="arrow" className="h-4 w-4" />
            </Link>
          </div>
          <Suspense fallback={null}>
            <UpcomingTournaments />
          </Suspense>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" aria-labelledby="faq-heading" className="scroll-mt-32 border-t border-foreground/10 bg-foreground/3">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-20 sm:px-6 lg:grid-cols-[1fr_1.6fr]">
          <SectionHeading id="faq-heading" kicker="Questions" title="Frequently asked questions">
            Can&apos;t find your answer? Call us or send an enquiry below.
          </SectionHeading>
          <div className="divide-y divide-foreground/10 rounded-2xl border border-foreground/10 bg-background">
            {FAQS.map((f) => (
              <details key={f.q} className="group px-6 py-5 [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-bold">
                  {f.q}
                  <span aria-hidden className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent/15 text-lg leading-none text-accent-ink transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 leading-relaxed text-foreground/70">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Enquiry */}
      <section id="enquire" aria-labelledby="enquire-heading" className="mx-auto max-w-7xl scroll-mt-32 px-4 py-20 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.2fr]">
          <div>
            <SectionHeading id="enquire-heading" kicker="Get in touch" title="Get a wholesale quote">
              Tell us the product, quantity, sizes and your design idea. We&apos;ll reply with a mock-up and price.
            </SectionHeading>
            <a
              href={telHref(CONTACT_PHONES[0])}
              className="mt-8 inline-flex items-center gap-2 rounded-md bg-accent px-6 py-3 text-sm font-bold text-accent-foreground hover:bg-accent-hover"
            >
              Call +91 {displayPhone(CONTACT_PHONES[0])}
            </a>
            <div className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <div>
                <p className="text-sm font-bold">Phone &amp; email</p>
                <ContactDetails tone="page" className="mt-3" />
              </div>
              <div className="text-sm">
                <p className="font-bold">Factory</p>
                <address className="mt-3 not-italic leading-relaxed text-foreground/80">
                  {FACTORY_ADDRESS[0]}
                  <br />
                  {FACTORY_ADDRESS[1]}
                </address>
              </div>
            </div>
          </div>
          <EnquiryForm groups={CATEGORIES.map((cat) => ({ label: cat.title, products: ALL_PRODUCTS.filter((p) => p.category === cat.key).map((p) => p.name) }))} />
        </div>
      </section>
    </main>
  );
}

// The live delivered figure. Streams in; until then (or if the database is down) shows the base figure.
function Delivered() {
  return (
    <Suspense fallback={formatDelivered(DELIVERED_BEFORE_APP)}>
      <DeliveredCount />
    </Suspense>
  );
}

async function DeliveredCount() {
  return formatDelivered(await getDeliveredCount());
}

// Photos staff add at /manage/designs. Left out until there are enough of them.
async function RecentlyDelivered() {
  const designs = await getHomeDesigns();
  if (designs.length === 0) return null;
  return (
    <section id="recent" aria-labelledby="recent-heading" className="scroll-mt-32 border-b border-foreground/10">
      <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <div className="flex items-start justify-between gap-4">
          <SectionHeading id="recent-heading" kicker="Fresh from the factory" title="Recently delivered">
            Real orders we have just designed, printed and stitched for our customers.
          </SectionHeading>
          <Link
            href="/delivered"
            aria-label="See all deliveries"
            className="mt-6 inline-flex shrink-0 items-center gap-1.5 rounded-full border border-foreground/20 px-4 py-2 text-sm font-bold hover:bg-foreground/5"
          >
            <span className="hidden sm:inline">See all</span>
            <span aria-hidden="true" className="text-lg leading-none">&gt;</span>
          </Link>
        </div>
        <RecentDesigns row items={designs.map(toPublicDesign)} />
      </div>
    </section>
  );
}

// Up to three tournaments still to come; nothing when none are announced (the button above still links to all).
async function UpcomingTournaments() {
  const upcoming = (await getTournaments()).filter((t) => !t.finished).slice(0, 3);
  if (upcoming.length === 0) return null;
  return (
    <ul className="mt-12 grid gap-6 text-foreground sm:grid-cols-2 lg:grid-cols-3">
      {upcoming.map((t) => (
        <li key={t.id}>
          <TournamentCard t={t} />
        </li>
      ))}
    </ul>
  );
}

function SectionHeading({ id, kicker, title, children }: { id: string; kicker: string; title: string; children?: React.ReactNode }) {
  return (
    <div className="max-w-2xl">
      <p className="text-sm font-semibold text-accent-ink">{kicker}</p>
      <h2 id={id} className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">{title}</h2>
      {children && <p className="mt-4 text-lg leading-relaxed text-foreground/70">{children}</p>}
    </div>
  );
}
