import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import StaffBar from "../../../components/StaffBar";
import { PageTitle } from "../../../tournaments/ui";
import TournamentForm from "../TournamentForm";

export const metadata: Metadata = {
  title: "New tournament: Prostyle Sports Wear",
  robots: { index: false, follow: false },
};

export default function NewTournamentPage() {
  return (
    <Suspense fallback={<p className="p-8 text-center text-sm text-foreground/60">Loading…</p>}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const user = await requireUser();
  return (
    <>
      <StaffBar user={user} />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6">
        <Link href="/manage/tournaments" className="text-sm font-semibold text-foreground/60 hover:text-accent-ink">
          ← Tournaments
        </Link>
        <div className="mt-3">
          <PageTitle eyebrow="Events" title="New tournament">
            Choose the format and the week it starts. You can add the exact date, poster and payment details later.
          </PageTitle>
        </div>
        <div className="mt-6">
          <TournamentForm />
        </div>
      </main>
    </>
  );
}
