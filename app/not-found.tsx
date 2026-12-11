import Link from "next/link";

// Shown for any address that doesn't exist (and for notFound() calls without a closer not-found page).
export default function NotFound() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-24">
      <div className="max-w-lg text-center">
        <p className="text-sm font-semibold text-accent-ink">Error 404</p>
        <h1 className="mt-2 text-4xl font-black tracking-tight sm:text-5xl">Page not found</h1>
        <p className="mt-4 text-lg text-foreground/70">
          The page you&apos;re looking for doesn&apos;t exist or has moved. Try one of these instead:
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/" className="rounded-md bg-accent px-5 py-2.5 text-sm font-bold text-accent-foreground hover:bg-accent-hover">
            Home
          </Link>
          <Link href="/products" className="rounded-md border border-foreground/20 px-5 py-2.5 text-sm font-semibold hover:bg-foreground/5">
            Products
          </Link>
          <Link href="/designs" className="rounded-md border border-foreground/20 px-5 py-2.5 text-sm font-semibold hover:bg-foreground/5">
            Designs
          </Link>
          <Link href="/#enquire" className="rounded-md border border-foreground/20 px-5 py-2.5 text-sm font-semibold hover:bg-foreground/5">
            Get a quote
          </Link>
        </div>
      </div>
    </main>
  );
}
