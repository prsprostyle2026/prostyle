import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { DESIGNS_ON_HOME, MIN_DESIGNS_TO_SHOW } from "@/lib/recent-design-options";
import { getAllRecentDesigns } from "@/lib/recent-designs";
import StaffBar from "../../components/StaffBar";
import { PageTitle, btn } from "../../tournaments/ui";
import DesignCard from "./DesignCard";
import UploadForm from "./UploadForm";

export const metadata: Metadata = {
  title: "Recent designs: Prostyle Sports Wear",
  robots: { index: false, follow: false },
};

// Staff add photos of completed work here; the latest show on the home page.
export default function RecentDesignsPage() {
  return (
    <Suspense fallback={<p className="p-8 text-center text-sm text-foreground/60">Loading…</p>}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const user = await requireUser();
  const designs = await getAllRecentDesigns();
  const shown = designs.filter((d) => d.shown);
  const live = shown.length >= MIN_DESIGNS_TO_SHOW;
  const onHome = new Set(live ? shown.slice(0, DESIGNS_ON_HOME).map((d) => d.id) : []);
  const missing = MIN_DESIGNS_TO_SHOW - shown.length;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

  return (
    <>
      <StaffBar user={user} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        <PageTitle eyebrow="Home page" title="Recent designs" actions={<Link href="/#recent" className={btn.outline}>See home page</Link>}>
          Photos of completed orders. The home page shows the latest {DESIGNS_ON_HOME} as &ldquo;Recently delivered&rdquo;, and its &gt; button opens a page with all of them. Hidden designs show on neither.
        </PageTitle>
        <p role="status" className={`mt-6 rounded-xl px-4 py-3 text-sm font-semibold ${live ? "bg-green-600/10 text-green-800 dark:text-green-300" : "bg-accent/15"}`}>
          {live
            ? `The section is on the home page, showing ${onHome.size} designs.`
            : `The section isn't on the home page yet. Add ${missing} more ${missing === 1 ? "design" : "designs"}: it needs at least ${MIN_DESIGNS_TO_SHOW}.`}
        </p>
        <UploadForm today={today} />
        <h2 className="mt-10 text-lg font-bold">All designs ({designs.length})</h2>
        {designs.length === 0 ? (
          <p className="mt-3 rounded-xl border border-foreground/10 px-4 py-12 text-center text-sm text-foreground/60">No designs yet. Add the first photos above.</p>
        ) : (
          <ul className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {designs.map((d) => (
              <DesignCard key={`${d.id}|${d.title}|${d.deliveredOn}`} d={d} onHome={onHome.has(d.id)} />
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
