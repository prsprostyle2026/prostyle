import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getDeliveredDesigns, toPublicDesign } from "@/lib/recent-designs";
import RecentDesigns from "../components/RecentDesigns";

export const metadata: Metadata = {
  title: "Recently Delivered: Prostyle Sports Wear",
  description: "Jerseys, t-shirts and uniforms we have designed, printed and stitched for our customers.",
};

// Every delivered design staff have added at /manage/designs, newest first. Opened from the home page.
export default function DeliveredPage() {
  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-3xl">
          <p className="text-sm font-semibold text-accent-ink">Fresh from the factory</p>
          <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Recently delivered</h1>
          <p className="mt-2 text-foreground/70">Real orders we have designed, printed and stitched for our customers, newest first.</p>
        </div>
        <Link href="/#enquire" className="rounded-lg bg-accent px-4 py-2.5 text-sm font-bold text-accent-foreground hover:bg-accent-hover">
          Get a quote
        </Link>
      </div>
      <Suspense fallback={<p className="mt-8 text-sm text-foreground/60">Loading…</p>}>
        <AllDesigns />
      </Suspense>
    </main>
  );
}

async function AllDesigns() {
  const designs = await getDeliveredDesigns();
  if (designs.length === 0) {
    return <p className="mt-8 rounded-xl border border-foreground/10 px-4 py-12 text-center text-foreground/60">No photos yet. Check back soon.</p>;
  }
  return <RecentDesigns items={designs.map(toPublicDesign)} />;
}
