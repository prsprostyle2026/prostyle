import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { requireDesignsUser } from "@/lib/auth";
import { getDesignsBy } from "@/lib/recent-designs";
import StaffBar from "../components/StaffBar";
import DesignCard from "../manage/designs/DesignCard";
import UploadForm from "../manage/designs/UploadForm";
import { PageTitle } from "../tournaments/ui";

export const metadata: Metadata = {
  title: "My designs: Prostyle Sports Wear",
  robots: { index: false, follow: false },
};

// The only page a designer login has: add photos, and see which are approved. Staff have /manage/designs.
export default function MyDesignsPage() {
  return (
    <Suspense fallback={<p className="p-8 text-center text-sm text-foreground/60">Loading…</p>}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const user = await requireDesignsUser();
  if (user.role === "staff") redirect("/manage/designs");
  const designs = await getDesignsBy(user.username);
  const waiting = designs.filter((d) => d.status === "pending").length;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

  return (
    <>
      <StaffBar user={user.username} variant="designer" />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        <PageTitle eyebrow="Designer" title="My designs">
          Add photos of completed work. Prostyle staff check each one before it goes on the website.
        </PageTitle>
        <UploadForm today={today} needsApproval />
        <h2 className="mt-10 text-lg font-bold">
          Your designs ({designs.length}){waiting > 0 && <span className="ml-2 text-sm font-semibold text-foreground/60">{waiting} waiting for approval</span>}
        </h2>
        {designs.length === 0 ? (
          <p className="mt-3 rounded-xl border border-foreground/10 px-4 py-12 text-center text-sm text-foreground/60">No designs yet. Add your first photos above.</p>
        ) : (
          <ul className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {designs.map((d) => (
              <DesignCard key={`${d.id}|${d.title}|${d.deliveredOn}`} d={d} mine />
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
