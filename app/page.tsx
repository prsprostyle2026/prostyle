import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { Suspense } from "react";
import { ALL_PRODUCTS, BUYERS, CATEGORIES, FABRICS, SCHOOL_FABRICS, type Category } from "@/lib/catalog";
import { CONTACT_EMAIL, CONTACT_PHONES, FACEBOOK_URL, FACTORY_ADDRESS, INSTAGRAM_URL, displayPhone, telHref } from "@/lib/contact";
import { productPath } from "@/lib/product-pages";
import { SITE_URL } from "@/lib/site";
import { DESIGNS } from "@/lib/designs";
import { DELIVERED_BEFORE_APP, formatDelivered, getDeliveredCount } from "@/lib/delivered";
import { getHomeDesigns, toPublicDesign } from "@/lib/recent-designs";
import { getTournaments } from "@/lib/tournaments";
import ColourPicker from "./components/ColourPicker";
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
  { icon: "shield", title: "Prints that last", text: "Sublimation dyes the design into the fabric, so it won't crack or peel, and the colours are made to last." },
  { icon: "building", title: "Made under one roof", text: "Design, printing, cutting and stitching in our own Bengaluru factory, with factory-direct prices." },
  { icon: "users", title: "Every player covered", text: "Names, numbers and sponsor logos at no extra cost, in sizes from kids to 4XL." },
  { icon: "trophy", title: "Fabric for every sport", text: "Dot-knit, honeycomb, mesh, lycra, cotton and more, matched to your game and budget." },
] as const;

const STEPS = [
  { title: "Share your idea", text: "Send your logo, colours, reference images, quantity and sizes. Orders start from 5 pieces." },
  { title: "Mock-up & quote", text: "We design a digital mock-up and send a wholesale price." },
  { title: "Approve & confirm", text: "Approve the design and size list, and confirm with an advance by UPI or net banking." },
  { title: "Print, stitch, deliver", text: "We sublimate, stitch and quality-check, dispatch within 5 days, and deliver anywhere in India." },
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

// Products shown with a photo under "What we make", the first one largest. The rest are listed by name.
const FEATURED: Record<Category, string[]> = {
  sportswear: ["PS-CJ", "PS-FJ", "PS-BB", "PS-KB", "PS-VB"],
  school: ["SU-HT", "SU-PE", "SU-SK", "SU-SS"],
};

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

// Slanted photos at the top of the page. `at` is the part of the photo to keep in view.
const HERO_PHOTOS = [
  { src: "/products/ps-fj.jpg", at: "22% 50%" },
  { src: "/products/ps-bb.jpg", at: "30% 20%" },
  { src: "/products/ps-cj.jpg", at: "22% 50%" },
];

const headingCls = "mt-2 text-balance text-3xl font-black uppercase italic leading-[1.05] tracking-tight sm:text-5xl";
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
      <section className="relative overflow-clip bg-neutral-950 text-white">
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_80%_40%,rgba(212,161,42,0.28),transparent_60%)]" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[1fr_1.1fr] lg:gap-14">
          <div>
            <p className="text-sm font-semibold text-gold-light">Sublimation sportswear &amp; school uniforms</p>
            <h1 className="mt-4 text-5xl font-black uppercase italic leading-[0.95] tracking-tight sm:text-7xl lg:text-6xl xl:text-[5.25rem]">
              <span className="block text-balance">Designed by you.</span> <span className="block text-balance text-gold-light">Made by Prostyle.</span>
            </h1>
            <p className="mt-5 text-xl font-bold sm:text-2xl">Colours that stay bold. Kits that never quit.</p>
            <p className="mt-4 max-w-xl text-lg leading-relaxed text-neutral-300">
              Custom jerseys, t-shirts, polos and school uniforms, designed, printed and stitched in our own factory for
              teams, schools, companies and resellers.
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
            <ul className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-neutral-300">
              {["Names & numbers included", "Factory-direct prices", "Delivery across India"].map((x) => (
                <li key={x} className="inline-flex items-center gap-1.5"><Icon name="check" className="h-4 w-4 text-gold-light" />{x}</li>
              ))}
            </ul>
          </div>
          {/* Slanted like the logo. The photos lean back the other way, so they stay upright. */}
          <div aria-hidden className="flex h-64 gap-2.5 px-4 sm:h-96 sm:gap-4 sm:px-8 lg:h-[30rem] lg:px-6">
            {HERO_PHOTOS.map((p, i) => (
              <div key={p.src} className={`hero-panel relative flex-1 -skew-x-6 overflow-hidden rounded-xl ring-1 ring-white/15 ${i === 1 ? "ring-2 ring-gold" : "my-5 sm:my-8"}`} style={{ animationDelay: `${i * 90}ms` }}>
                <div className="hero-zoom absolute inset-y-0 -inset-x-[18%] skew-x-6">
                  <Image src={p.src} alt="" fill sizes="(min-width: 1024px) 720px, 380px" loading="eager" fetchPriority={i === 1 ? "high" : "auto"} className="object-cover" style={{ objectPosition: p.at }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Stats */}
      <section aria-label="Prostyle in numbers" className="bg-gold-light text-neutral-950">
        <dl className="mx-auto grid max-w-7xl grid-cols-2 gap-y-6 px-4 py-7 sm:px-6 lg:grid-cols-4">
          {STATS.map((s) => (
            <div key={s.label} className="flex flex-col-reverse justify-end px-2 text-center">
              <dt className="mt-0.5 text-sm font-medium">{s.label}</dt>
              <dd className="text-3xl font-black italic tracking-tight tabular-nums sm:text-4xl">{s.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* What we make */}
      <section aria-labelledby="make-heading" className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <SectionHeading id="make-heading" kicker="What we make" title="Two ranges, one factory">
          Everything is made to order in your colours, from a single team&apos;s jerseys to a whole school&apos;s uniforms.
        </SectionHeading>
        {CATEGORIES.map((cat) => {
          const products = ALL_PRODUCTS.filter((p) => p.category === cat.key);
          const featured = FEATURED[cat.key].flatMap((code) => products.filter((p) => p.code === code));
          const others = products.filter((p) => !featured.includes(p));
          const big = cat.key === "sportswear"; // the first photo takes four spaces
          return (
            <div key={cat.key} className="mt-12">
              <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
                <div className="max-w-2xl">
                  <h3 className="text-2xl font-black tracking-tight">{cat.title}</h3>
                  <p className="mt-1.5 text-foreground/70">{cat.intro}</p>
                </div>
                <Link href={`/products#${cat.key}`} className="inline-flex items-center gap-1.5 text-sm font-bold text-accent-ink hover:underline">
                  Fabrics, sizes and options
                  <Icon name="arrow" className="h-4 w-4" />
                </Link>
              </div>
              {/* Phones: one row to swipe through. Larger screens: a grid. */}
              <ul className="-mx-4 mt-6 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:p-0 lg:grid-cols-4">
                {featured.map((p, i) => (
                  <li key={p.code} className={`w-[72vw] shrink-0 snap-start sm:w-auto ${big && i === 0 ? "sm:col-span-2 lg:row-span-2" : ""}`}>
                    <Link
                      href={productPath(p.code)}
                      className={`group relative block overflow-hidden rounded-2xl bg-neutral-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${big && i === 0 ? "aspect-[4/3] sm:aspect-[3/2] lg:aspect-auto lg:h-full" : "aspect-[4/3]"}`}
                    >
                      {p.photo && (
                        <Image
                          src={p.photo.src}
                          alt=""
                          fill
                          sizes={big && i === 0 ? "(min-width: 1024px) 620px, 100vw" : "(min-width: 1024px) 400px, (min-width: 640px) 65vw, 95vw"}
                          className={`object-cover transition-transform duration-500 motion-safe:group-hover:scale-105 ${p.photo.fit === "top" ? "object-top" : big && i === 0 ? "" : "object-left"}`}
                        />
                      )}
                      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/60 to-transparent px-4 pb-3 pt-12 text-white">
                        <span className={`block font-bold leading-tight ${big && i === 0 ? "text-xl sm:text-2xl" : "text-sm sm:text-base"}`}>{p.name}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-sm text-foreground/70">
                <span className="font-semibold text-foreground">Also made here:</span> {others.map((p, i) => (
                  <span key={p.code}>
                    {i > 0 && ", "}
                    <Link href={productPath(p.code)} className="underline decoration-foreground/30 underline-offset-2 hover:text-accent-ink">{p.name}</Link>
                  </span>
                ))}.
              </p>
            </div>
          );
        })}
      </section>

      <Suspense fallback={null}>
        <RecentlyDelivered />
      </Suspense>

      {/* Who we supply: two lines of large text that slide past each other as the page scrolls. */}
      <section aria-labelledby="buyers-heading" className="overflow-x-clip bg-gold-light py-14 text-neutral-950 sm:py-20">
        <h2 id="buyers-heading" className="px-4 text-center text-base font-bold">Supplying kit to</h2>
        <ul className="mt-5 space-y-2 px-4 text-center text-3xl font-black uppercase italic leading-tight tracking-tight sm:text-6xl">
          {[BUYERS.slice(0, 3), BUYERS.slice(3)].map((row, i) => (
            <li key={row[0]}>
              <ul className={`slide-row flex flex-wrap justify-center gap-x-10 gap-y-2 sm:gap-x-16 ${i ? "slide-back" : ""}`}>
                {row.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </section>

      {/* Why Prostyle */}
      <section aria-labelledby="why-heading">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
          <SectionHeading id="why-heading" kicker="Why Prostyle" title="Built to perform, made to last" />
          <ul className="mt-10 grid gap-3 sm:grid-cols-2 sm:gap-4 lg:auto-rows-[17rem] lg:grid-cols-4">
            <WhyTile {...WHY[0]} photo="/products/ps-vn.jpg" className="min-h-96 sm:col-span-2 lg:row-span-2" large />
            <WhyTile {...WHY[2]} photo="/products/ps-fj.jpg" className="min-h-72 sm:col-span-2 lg:min-h-0" />
            <WhyTile {...WHY[1]} className="bg-gold-light text-neutral-950" />
            <WhyTile {...WHY[3]} className="bg-neutral-900 text-white" />
          </ul>
        </div>
      </section>

      <ColourPicker />

      {/* How ordering works */}
      <section aria-labelledby="process-heading" className="border-y border-foreground/10 bg-foreground/3">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
          <SectionHeading id="process-heading" kicker="Wholesale orders" title="How ordering works" />
          <ol className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, i) => (
              <li key={s.title} className="reveal grid grid-cols-[3.5rem_1fr] sm:block">
                <div className="row-span-2 flex items-start gap-4 sm:items-center">
                  <span className="text-5xl font-black italic leading-none text-accent-ink"><span className="sr-only">Step </span>{i + 1}</span>
                  <span aria-hidden className="hidden h-0.5 flex-1 bg-accent/40 sm:block" />
                </div>
                <p className="text-lg font-bold sm:mt-4">{s.title}</p>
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

      {/* FAQ */}
      <section id="faq" aria-labelledby="faq-heading" className="scroll-mt-32">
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
      <section id="enquire" aria-labelledby="enquire-heading" className="scroll-mt-32 border-t border-foreground/10 bg-foreground/3">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-20 sm:px-6 lg:grid-cols-[1fr_1.2fr]">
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

      {/* Tournaments */}
      <section aria-labelledby="tournaments-heading" className="bg-neutral-950 text-white">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold text-gold-light">Play with us</p>
              <h2 id="tournaments-heading" className={headingCls}>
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
    <section id="recent" aria-labelledby="recent-heading" className="scroll-mt-32 border-t border-foreground/10">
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
  let upcoming: Awaited<ReturnType<typeof getTournaments>>;
  try {
    upcoming = (await getTournaments()).filter((t) => !t.finished).slice(0, 3);
  } catch (err) {
    unstable_rethrow(err);
    // The home page must still load if the database is down.
    console.error("Could not load tournaments:", err);
    return null;
  }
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

// One reason to choose us: a tile with a photo behind it, or a plain coloured one.
function WhyTile({ icon, title, text, photo, large = false, className }: (typeof WHY)[number] & { photo?: string; large?: boolean; className: string }) {
  return (
    <li className={`reveal relative flex flex-col justify-end overflow-clip rounded-3xl p-6 ${photo ? "bg-neutral-900 text-white" : ""} ${className}`}>
      {photo && (
        <>
          <Image src={photo} alt="" fill sizes="(min-width: 1024px) 860px, 160vw" className="object-cover object-left" />
          <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/50 to-transparent" />
        </>
      )}
      {!photo && <Icon name={icon} className="mb-6 h-10 w-10 lg:mb-auto" />}
      <p className={`relative font-black italic leading-tight ${large ? "text-3xl sm:text-4xl" : "text-2xl"}`}>{title}</p>
      <p className={`relative mt-2 leading-relaxed ${large ? "max-w-md text-lg" : "max-w-md text-sm"}`}>{text}</p>
    </li>
  );
}

function SectionHeading({ id, kicker, title, children }: { id: string; kicker: string; title: string; children?: React.ReactNode }) {
  return (
    <div className="reveal max-w-2xl">
      <p className="text-sm font-semibold text-accent-ink">{kicker}</p>
      <h2 id={id} className={headingCls}>{title}</h2>
      {children && <p className="mt-4 text-lg leading-relaxed text-foreground/70">{children}</p>}
    </div>
  );
}
