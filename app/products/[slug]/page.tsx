import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ALL_PRODUCTS, FABRICS, SCHOOL_FABRICS } from "@/lib/catalog";
import { quoteMessage, whatsappHref } from "@/lib/contact";
import { DESIGN_IMAGE, DESIGNS } from "@/lib/designs";
import { PRODUCT_PAGES, productPath } from "@/lib/product-pages";
import { SITE_URL } from "@/lib/site";
import { WhatsAppTopic } from "@/app/components/whatsappTopic";
import { Icon } from "@/app/tournaments/ui";

export const generateStaticParams = () => PRODUCT_PAGES.map(({ slug }) => ({ slug }));

function find(slug: string) {
  const page = PRODUCT_PAGES.find((p) => p.slug === slug);
  const product = page && ALL_PRODUCTS.find((p) => p.code === page.code);
  return page && product ? { page, product } : null;
}

export async function generateMetadata({ params }: PageProps<"/products/[slug]">): Promise<Metadata> {
  const found = find((await params).slug);
  if (!found) return { title: "Product not found: Prostyle Sports Wear" };
  const { page, product } = found;
  const title = `${page.title} in Bengaluru: Prostyle Sports Wear`;
  const description = `${product.description} Made to order in Bengaluru from 5 pieces, with delivery across India.`;
  return {
    title,
    description,
    alternates: { canonical: `/products/${page.slug}` },
    openGraph: { title, description, images: product.photo && [product.photo.src] },
  };
}

// Catalogue designs shown on jersey and t-shirt pages.
const SAMPLE_DESIGNS = ["07", "20", "50", "33"].flatMap((no) => DESIGNS.filter((d) => d.no === no));

// One product: photo, what it's for, fabrics, sizes and options, with a quote link that fills in the product.
export default async function ProductPage({ params }: PageProps<"/products/[slug]">) {
  const found = find((await params).slug);
  if (!found) notFound();
  const { page, product } = found;
  const fabrics = [...FABRICS, ...SCHOOL_FABRICS].filter((f) => product.fabrics.includes(f.name));
  const others = ALL_PRODUCTS.filter((p) => p.category === product.category && p !== product && p.photo).slice(0, 4);
  const quote = `/?product=${page.slug}#enquire`;
  const showDesigns = product.category === "sportswear" && !product.shape;
  const breadcrumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Products", item: `${SITE_URL}/products` },
      { "@type": "ListItem", position: 2, name: page.title, item: `${SITE_URL}/products/${page.slug}` },
    ],
  };

  return (
    <main className="flex-1">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbs).replace(/</g, "\\u003c") }} />
      <WhatsAppTopic what={page.title.toLowerCase()} />

      <section className="bg-neutral-950 text-white">
        <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-10 sm:px-6 sm:py-14 lg:grid-cols-2 lg:gap-14">
          <div>
            <nav aria-label="Breadcrumb" className="text-sm font-semibold text-gold-light">
              <Link href="/products" className="hover:underline">Products</Link>
              <span aria-hidden className="mx-2 text-white/50">/</span>
              <span className="text-neutral-300">{product.name}</span>
            </nav>
            <h1 className="mt-3 text-balance text-4xl font-black uppercase italic leading-[0.98] tracking-tight sm:text-6xl">{page.title}</h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-neutral-200">{page.about}</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href={quote} className="inline-flex items-center gap-2 rounded-md bg-gold px-6 py-3 text-sm font-bold text-black hover:bg-gold-light">
                Get a quote
                <Icon name="arrow" className="h-4 w-4" />
              </Link>
              <a href={whatsappHref(quoteMessage(page.title.toLowerCase()))} target="_blank" rel="noopener noreferrer" className="inline-flex items-center rounded-md border border-white/25 px-6 py-3 text-sm font-semibold hover:border-white/60 hover:bg-white/5">
                Ask on WhatsApp
              </a>
            </div>
            <ul className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-sm text-neutral-300">
              {["Orders from 5 pieces", "Mock-up before you order", "Delivery across India"].map((x) => (
                <li key={x} className="inline-flex items-center gap-1.5"><Icon name="check" className="h-4 w-4 text-gold-light" />{x}</li>
              ))}
            </ul>
          </div>
          {product.photo && (
            <div className={`relative aspect-[3/2] overflow-hidden rounded-3xl ${product.photo.fit === "contain" ? "bg-white" : "bg-neutral-900"}`}>
              <Image
                src={product.photo.src}
                alt={`${product.name} by Prostyle Sports Wear`}
                fill
                sizes="(min-width: 1024px) 620px, 100vw"
                loading="eager"
                fetchPriority="high"
                className={product.photo.fit === "contain" ? "object-contain p-4" : product.photo.fit === "top" ? "object-cover object-top" : "object-cover"}
              />
            </div>
          )}
        </div>
      </section>

      <div className="mx-auto grid max-w-7xl gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[1.6fr_1fr]">
        <section aria-labelledby="fabrics-heading">
          <h2 id="fabrics-heading" className="text-2xl font-black tracking-tight">Fabrics you can choose</h2>
          <dl className="mt-5 divide-y divide-foreground/10 border-y border-foreground/10">
            {fabrics.map((f) => (
              <div key={f.name} className="grid gap-x-6 gap-y-1 py-4 sm:grid-cols-[12rem_1fr]">
                <dt className="font-bold">{f.name}</dt>
                <dd className="text-foreground/75">{f.feel}</dd>
              </div>
            ))}
          </dl>
        </section>
        <div className="space-y-10">
          <section aria-labelledby="options-heading">
            <h2 id="options-heading" className="text-2xl font-black tracking-tight">Options</h2>
            <ul className="mt-5 space-y-2.5">
              {product.options.map((o) => (
                <li key={o} className="flex items-start gap-2.5"><Icon name="check" className="mt-0.5 h-5 w-5 shrink-0 text-accent-ink" />{o}</li>
              ))}
            </ul>
          </section>
          <section aria-labelledby="sizes-heading">
            <h2 id="sizes-heading" className="text-2xl font-black tracking-tight">Sizes</h2>
            <p className="mt-3">{product.sizes}</p>
            <Link href="/size-guide" className="mt-2 inline-block text-sm font-bold text-accent-ink hover:underline">See the size guide</Link>
          </section>
        </div>
      </div>

      {showDesigns && (
        <section aria-labelledby="designs-heading" className="border-t border-foreground/10 bg-foreground/3">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h2 id="designs-heading" className="text-2xl font-black tracking-tight">Start from a ready-made design</h2>
              <Link href="/designs" className="text-sm font-bold text-accent-ink hover:underline">See all {DESIGNS.length} designs</Link>
            </div>
            <ul className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
              {SAMPLE_DESIGNS.map((d) => (
                <li key={d.no}>
                  <Link href="/designs" className="block overflow-hidden rounded-xl border border-foreground/10 bg-white">
                    <Image src={d.src} alt={`Design ${d.no}, front and back`} width={DESIGN_IMAGE.width} height={DESIGN_IMAGE.height} sizes="(min-width: 1024px) 300px, 50vw" className="h-auto w-full" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <section aria-labelledby="more-heading" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <h2 id="more-heading" className="text-2xl font-black tracking-tight">{product.category === "school" ? "More for your school" : "More sportswear"}</h2>
        <ul className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {others.map((p) => (
            <li key={p.code}>
              <Link href={productPath(p.code)} className="group block font-bold">
                <span className={`relative block aspect-[4/3] overflow-hidden rounded-2xl ${p.photo?.fit === "contain" ? "bg-white" : "bg-neutral-900"}`}>
                  {p.photo && <Image src={p.photo.src} alt="" fill sizes="(min-width: 1024px) 400px, 65vw" className={p.photo.fit === "contain" ? "object-contain p-3" : `object-cover ${p.photo.fit === "top" ? "object-top" : "object-left"}`} />}
                </span>
                <span className="mt-2.5 block group-hover:underline">{p.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
