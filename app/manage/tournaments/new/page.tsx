import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import StaffBar from "../../../components/StaffBar";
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
        <h1 className="mt-2 text-2xl font-black uppercase italic tracking-tight">New tournament</h1>
        <div className="mt-6 rounded-2xl border border-foreground/10 p-5 sm:p-6">
          <TournamentForm />
        </div>
      </main>
    </>
  );
}
