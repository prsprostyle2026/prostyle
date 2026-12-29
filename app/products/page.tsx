import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import SizeChart, { HowToMeasure } from "../components/SizeChart";
import { ALL_PRODUCTS, CATEGORIES, FABRICS, SCHOOL_FABRICS, type Fabric, type Product, type Shape } from "@/lib/catalog";
import { CONTACT_PHONES, displayPhone, telHref, whatsappHref } from "@/lib/contact";
import { productPath } from "@/lib/product-pages";

export const metadata: Metadata = {
  title: "Products: Prostyle Sports Wear",
  description:
    "Custom sublimation jerseys, t-shirts, polos, shorts, track pants and complete school uniforms: every product, fabric and size, made to order in Bengaluru.",
};

const JUMP_LINKS = [
  ...CATEGORIES.map((c) => ({ label: c.title, href: `#${c.key}` })),
  { label: "Fabrics", href: "#fabrics" },
  { label: "Size chart", href: "#sizes" },
];

// Pattern colours for the garment illustrations, one per product card.
const SWATCHES = [
  ["#d4a12a", "#0b0b0b"],
  ["#1f4fd1", "#f5c842"],
  ["#c81e1e", "#141414"],
  ["#0f8a5f", "#f2f2f2"],
  ["#6b2bd9", "#d4a12a"],
  ["#0b0b0b", "#e0b03a"],
];


// The full product catalogue: every product, the fabrics and the size chart. The home page links here.
export default function ProductsPage() {
  return (
    <main className="flex-1">
      {/* Page header */}
      <section className="relative overflow-hidden bg-neutral-950 text-white">
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(212,161,42,0.22),transparent_55%)]" />
        <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20">
          <p className="text-sm font-semibold text-gold-light">Products</p>
          <h1 className="mt-2 text-4xl font-black tracking-tight sm:text-5xl">Our product range</h1>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-neutral-300">
            Sportswear and school uniforms, made to order in any design and colour. Orders start from 5 pieces, with
            delivery across India.
          </p>
          <nav aria-label="On this page" className="mt-8 flex flex-wrap gap-2">
            {JUMP_LINKS.map((l) => (
              <a key={l.href} href={l.href} className="rounded-full border border-white/20 px-4 py-1.5 text-sm font-semibold text-neutral-200 transition-colors hover:border-gold-light hover:text-gold-light">
                {l.label}
              </a>
            ))}
          </nav>
        </div>
      </section>

      {/* Products */}
      <section id="products" aria-label="Products" className="mx-auto max-w-7xl scroll-mt-32 px-4 py-16 sm:px-6">
        {CATEGORIES.map((cat) => (
          <div key={cat.key} id={cat.key} className="mt-16 scroll-mt-32 first:mt-0">
            <SectionHeading id={`${cat.key}-heading`} kicker={cat.key === "school" ? "For schools" : "For teams & companies"} title={cat.title}>
              {cat.intro}
            </SectionHeading>
            <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {ALL_PRODUCTS.filter((p) => p.category === cat.key).map((p, i) => (
                <ProductCard key={p.code} p={p} colors={SWATCHES[(i + (cat.key === "school" ? 3 : 0)) % SWATCHES.length]} />
              ))}
            </ul>
          </div>
        ))}
      </section>

      {/* Fabrics */}
      <section id="fabrics" aria-labelledby="fabrics-heading" className="scroll-mt-32 border-y border-foreground/10 bg-foreground/3">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <SectionHeading id="fabrics-heading" kicker="Choose your fabric" title="Our fabrics">
            Pick the fabric that suits your sport, school and budget. Any design works on any fabric.
          </SectionHeading>
          <FabricTable
            title="Sportswear fabrics"
            note="Sublimation bonds permanently with polyester, so all our sportswear fabrics are polyester or polyester blends. Every one is available for cricket jerseys too."
            fabrics={FABRICS}
          />
          <FabricTable
            title="School uniform fabrics"
            note="Polyester blends and 100% cotton for shirts, trousers, skirts and cotton tees, in white, solid colours or your school's checks. Cotton is dyed in your colours, with logos embroidered or screen-printed. Sublimated house, PT and track wear use the sportswear fabrics above."
            fabrics={SCHOOL_FABRICS}
          />
          <p className="mt-3 text-xs text-foreground/50">GSM = fabric weight in grams per square metre. Higher is thicker.</p>
        </div>
      </section>

      {/* Size chart */}
      <section id="sizes" aria-labelledby="sizes-heading" className="mx-auto max-w-7xl scroll-mt-32 px-4 py-16 sm:px-6">
        <SectionHeading id="sizes-heading" kicker="Find the right fit" title="Size chart">
          One chart for every sport: jerseys, t-shirts, shorts and pants, kids to adults, in inches. Send us the size
          list with your order, one line per player.
        </SectionHeading>
        <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_18rem]">
          <SizeChart />
          <div>
            <HowToMeasure />
            <Link
              href="/size-guide"
              className="mt-5 inline-block rounded-md border border-accent px-4 py-2 text-sm font-bold text-accent-ink hover:bg-accent/10"
            >
              Open printable size guide
            </Link>
          </div>
        </div>
      </section>

      {/* Call to action */}
      <section aria-labelledby="cta-heading" className="bg-neutral-950 text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-6 px-4 py-14 sm:px-6">
          <div className="max-w-2xl">
            <h2 id="cta-heading" className="text-3xl font-black tracking-tight">Ready to order?</h2>
            <p className="mt-2 text-neutral-300">Tell us what you need and we&apos;ll send a mock-up and price. Orders from 5 pieces.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/#enquire" className="inline-flex items-center rounded-md bg-gold px-6 py-3 text-sm font-bold text-black hover:bg-gold-light">
              Get a quote
            </Link>
            <a href={whatsappHref("Hi Prostyle, I'd like a quote for custom sportswear.")} target="_blank" rel="noopener noreferrer" className="inline-flex items-center rounded-md border border-white/25 px-6 py-3 text-sm font-semibold hover:border-white/60 hover:bg-white/5">
              WhatsApp us
            </a>
            <a href={telHref(CONTACT_PHONES[0])} className="inline-flex items-center rounded-md border border-white/25 px-6 py-3 text-sm font-semibold hover:border-white/60 hover:bg-white/5">
              Call +91 {displayPhone(CONTACT_PHONES[0])}
            </a>
          </div>
        </div>
      </section>
    </main>
  );
}

function ProductCard({ p, colors }: { p: Product; colors: string[] }) {
  return (
    <li className="flex flex-col overflow-hidden rounded-2xl border border-foreground/10 bg-foreground/3">
      {p.photo ? (
        <div className={`relative aspect-[3/2] overflow-hidden ${p.photo.fit === "contain" ? "bg-white" : "bg-neutral-900"}`}>
          <Image
            src={p.photo.src}
            alt={`${p.name} by Prostyle Sports Wear`}
            fill
            sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw"
            className={p.photo.fit === "contain" ? "object-contain p-4" : p.photo.fit === "top" ? "object-cover object-top" : "object-cover"}
          />
        </div>
      ) : (
        <div className="flex justify-center bg-neutral-100 py-6 dark:bg-neutral-900" aria-hidden>
          <Garment uid={p.code} shape={p.shape ?? "tee"} colors={colors} className="w-32" />
        </div>
      )}
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="text-lg font-bold">
            <Link href={productPath(p.code)} className="hover:underline">{p.name}</Link>
          </h3>
          <span className="font-mono text-xs text-foreground/50">{p.code}</span>
        </div>
        <p className="mt-2 text-sm text-foreground/70">{p.description}</p>
        <dl className="mt-4 space-y-2 text-sm">
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wider text-accent-ink">Fabrics</dt>
            <dd>{p.fabrics.join(" · ")}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wider text-accent-ink">Sizes</dt>
            <dd>
              {p.sizes}{" "}
              <a href="#sizes" className="whitespace-nowrap font-semibold text-accent-ink hover:underline">Size chart</a>
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wider text-accent-ink">Options</dt>
            <dd>{p.options.join(" · ")}</dd>
          </div>
        </dl>
        <Link href={productPath(p.code)} aria-label={`More about ${p.name}`} className="mt-auto pt-4 text-sm font-bold text-accent-ink hover:underline">
          More about this product
        </Link>
      </div>
    </li>
  );
}

function FabricTable({ title, note, fabrics }: { title: string; note: string; fabrics: Fabric[] }) {
  return (
    <div className="mt-10">
      <h3 className="text-lg font-bold">{title}</h3>
      <p className="mt-1 max-w-3xl text-sm text-foreground/70">{note}</p>
      <div className="mt-4 overflow-x-auto rounded-2xl border border-foreground/10 bg-background">
        <table className="w-full min-w-xl table-fixed text-left text-sm">
          <thead className="border-b border-foreground/10 bg-foreground/5 text-xs uppercase tracking-wider text-foreground/60">
            <tr>
              <th scope="col" className="w-1/4 px-4 py-3">Fabric</th>
              <th scope="col" className="w-[30%] px-4 py-3">Look &amp; feel</th>
              <th scope="col" className="px-4 py-3">Best for</th>
              <th scope="col" className="w-28 px-4 py-3 text-right">GSM</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-foreground/10">
            {fabrics.map((f) => (
              <tr key={f.name}>
                <th scope="row" className="px-4 py-3 font-semibold">{f.name}</th>
                <td className="px-4 py-3 text-foreground/70">{f.feel}</td>
                <td className="px-4 py-3 text-foreground/70">{f.bestFor}</td>
                <td className="px-4 py-3 text-right tabular-nums">{f.gsm}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// Product card illustration: a t-shirt, or simple shorts / pants / skirt silhouettes.
const OUTLINES: Record<Exclude<Shape, "tee" | "shirt">, string> = {
  shorts: "M50 30 L150 30 L162 130 L108 130 L100 80 L92 130 L38 130 Z",
  pants: "M58 18 L142 18 L150 190 L112 190 L100 70 L88 190 L50 190 Z",
  skirt: "M68 30 L132 30 L172 170 Q100 186 28 170 Z",
};

function Garment({ uid, shape, colors, className }: { uid: string; shape: Shape; colors: string[]; className?: string }) {
  if (shape === "tee") return <Tee uid={uid} colors={colors} className={className} />;
  const [base, stripe] = colors;
  if (shape === "shirt") {
    // Plain uniform shirt: solid colour, collar, button placket and a pocket.
    return (
      <svg viewBox="0 0 200 200" className={`drop-shadow-xl ${className}`}>
        <path d={TEE_PATH} fill="#f4f6fb" stroke="#0b0b0b" strokeOpacity="0.25" strokeWidth="2" strokeLinejoin="round" />
        <path d="M70 18 L100 52 L130 18 L118 14 L100 34 L82 14 Z" fill="#ffffff" stroke="#0b0b0b" strokeOpacity="0.3" strokeWidth="2" strokeLinejoin="round" />
        <path d="M100 52 L100 186" stroke="#0b0b0b" strokeOpacity="0.2" strokeWidth="2" />
        {[72, 98, 124, 150].map((y) => <circle key={y} cx="100" cy={y} r="3" fill={base} />)}
        <rect x="120" y="72" width="22" height="24" rx="2" fill="none" stroke={base} strokeWidth="2" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 200 200" className={`drop-shadow-xl ${className}`}>
      <path d={OUTLINES[shape]} fill={base} stroke="#0b0b0b" strokeOpacity="0.25" strokeWidth="2" strokeLinejoin="round" />
      <rect x={shape === "skirt" ? 68 : shape === "pants" ? 58 : 50} y={shape === "pants" ? 18 : 30} width={shape === "skirt" ? 64 : shape === "pants" ? 84 : 100} height="10" fill={stripe} />
      {shape !== "skirt" && <path d={shape === "pants" ? "M146 40 L150 190" : "M154 50 L160 125"} stroke={stripe} strokeWidth="6" />}
      {shape === "skirt" && <path d="M84 40 L64 176 M100 40 L100 180 M116 40 L136 176" stroke={stripe} strokeOpacity="0.5" strokeWidth="3" />}
    </svg>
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

const TEE_PATH = "M70 18 L40 28 L8 62 L32 86 L48 72 L48 186 L152 186 L152 72 L168 86 L192 62 L160 28 L130 18 Q100 44 70 18 Z";

// A simple t-shirt silhouette with a diagonal "sublimated" stripe pattern.
function Tee({ uid, colors: [base, stripe], className = "" }: { uid: string; colors: string[]; className?: string }) {
  const id = `tee-${uid}`;
  return (
    <svg viewBox="0 0 200 200" className={`drop-shadow-xl ${className}`}>
      <defs>
        <pattern id={id} width="40" height="40" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <rect width="40" height="40" fill={base} />
          <rect width="12" height="40" fill={stripe} opacity="0.85" />
          <rect x="18" width="4" height="40" fill={stripe} opacity="0.45" />
        </pattern>
      </defs>
      <path
        d={TEE_PATH}
        fill={`url(#${id})`}
        stroke="#0b0b0b"
        strokeOpacity="0.25"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M70 18 Q100 44 130 18" fill="none" stroke={stripe} strokeWidth="5" />
    </svg>
  );
}
