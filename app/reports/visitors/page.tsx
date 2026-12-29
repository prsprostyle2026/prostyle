import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { getVisitReport } from "@/lib/visits";
import StaffBar from "../../components/StaffBar";
import StatTiles from "../../components/StatTiles";

export const metadata: Metadata = {
  title: "Website visitors: Prostyle Sports Wear",
  robots: { index: false, follow: false },
};

const RANGES = [7, 30, 90];

export default function VisitorsPage({ searchParams }: PageProps<"/reports/visitors">) {
  return (
    <Suspense fallback={<p className="p-8 text-center text-sm text-foreground/60">Loading…</p>}>
      <VisitorsContent searchParams={searchParams} />
    </Suspense>
  );
}

async function VisitorsContent({ searchParams }: { searchParams: PageProps<"/reports/visitors">["searchParams"] }) {
  const user = await requireUser();
  const asked = Number((await searchParams).days);
  const days = RANGES.includes(asked) ? asked : 30;
  const { byDay, byPage } = await getVisitReport(days);
  const total = (k: "visit" | "view" | "quote" | "whatsapp" | "call" | "enquiries") => byDay.reduce((sum, d) => sum + d[k], 0);
  const num = (n: number) => n.toLocaleString("en-IN");

  return (
    <>
      <StaffBar user={user} />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
        <h1 className="text-2xl font-black uppercase italic tracking-tight">Website visitors</h1>
        <p className="mt-1 text-sm text-foreground/60">
          How often the public website is visited, and what people tap. Staff who are signed in aren&apos;t counted. Someone who
          comes back later counts as another visit.
        </p>
        <nav aria-label="Period" className="mt-5 flex flex-wrap gap-2">
          {RANGES.map((r) => (
            <Link
              key={r}
              href={`/reports/visitors?days=${r}`}
              aria-current={r === days ? "page" : undefined}
              className={`rounded-full border px-4 py-1.5 text-sm font-semibold ${r === days ? "border-accent bg-accent text-accent-foreground" : "border-foreground/20 hover:bg-foreground/5"}`}
            >
              Last {r} days
            </Link>
          ))}
        </nav>
        <StatTiles
          tiles={[
            { label: "Visits", value: num(total("visit")), strong: true },
            { label: "Pages opened", value: num(total("view")) },
            { label: "Tapped Get a quote", value: num(total("quote")) },
            { label: "Enquiries sent", value: num(total("enquiries")), strong: true },
            { label: "Tapped WhatsApp", value: num(total("whatsapp")) },
            { label: "Tapped a phone number", value: num(total("call")) },
          ]}
        />
        <CountTable
          title="By page"
          first="Page"
          columns={["Opened", "Get a quote", "WhatsApp", "Phone"]}
          rows={byPage.map((p) => ({ name: p.path === "/" ? "Home" : p.path, values: [p.view, p.quote, p.whatsapp, p.call] }))}
          empty="No visits counted in this period yet."
        />
        <CountTable
          title="By day"
          first="Day"
          columns={["Visits", "Pages opened", "Get a quote", "WhatsApp", "Phone", "Enquiries"]}
          rows={byDay.map((d) => ({ name: d.day, values: [d.visit, d.view, d.quote, d.whatsapp, d.call, d.enquiries] }))}
        />
      </main>
    </>
  );
}

function CountTable({ title, first, columns, rows, empty }: { title: string; first: string; columns: string[]; rows: { name: string; values: number[] }[]; empty?: string }) {
  return (
    <section className="mt-8">
      <h2 className="text-lg font-bold">{title}</h2>
      {rows.length === 0 ? (
        <p className="mt-3 rounded-xl border border-foreground/10 px-4 py-8 text-center text-sm text-foreground/60">{empty}</p>
      ) : (
        <div className="mt-3 overflow-x-auto rounded-xl border border-foreground/10">
          <table className="w-full text-sm">
            <thead className="border-b border-foreground/10 bg-foreground/5 text-xs text-foreground/70">
              <tr>
                <th scope="col" className="px-4 py-2.5 text-left">{first}</th>
                {columns.map((c) => (
                  <th key={c} scope="col" className="whitespace-nowrap px-4 py-2.5 text-right">{c}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-foreground/10">
              {rows.map((r) => (
                <tr key={r.name}>
                  <th scope="row" className="whitespace-nowrap px-4 py-2 text-left font-semibold">{r.name}</th>
                  {r.values.map((v, i) => (
                    <td key={columns[i]} className={`px-4 py-2 text-right tabular-nums ${v ? "" : "text-foreground/40"}`}>{v.toLocaleString("en-IN")}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
