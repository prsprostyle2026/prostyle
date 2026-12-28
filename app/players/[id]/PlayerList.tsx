"use client";

import { useState } from "react";
import PrintButton from "@/app/components/PrintButton";
import { RETAINED_LABELS, type RetainedAs } from "@/lib/auction-rules";
import { PLAYER_ROLES, PLAYER_ROLE_PLURALS, points, regNoQuery } from "@/lib/tournament-options";

export type ListedPlayer = {
  id: string;
  regNo: number | null;
  name: string;
  photoUrl: string;
  role: string;
  batting: string;
  bowling: string;
  city: string;
  previousTeam: string;
  achievements: string;
  basePrice: number;
  category: string;
  team: string; // the team they're already in, if any
  retainedAs: RetainedAs | null;
};

export default function PlayerList({ name, categories, players }: { name: string; categories: string[]; players: ListedPlayer[] }) {
  const [role, setRole] = useState("");
  const [category, setCategory] = useState("");
  const [q, setQ] = useState("");
  const no = regNoQuery(q);
  const text = q.trim().toLowerCase();
  // Everything but the player type, so each type's button can show how many it would give.
  const found = players.filter(
    (p) => (!category || p.category === category) && (!text || (no !== null ? p.regNo === no : `${p.name} ${p.city} ${p.previousTeam}`.toLowerCase().includes(text))),
  );
  const shown = found.filter((p) => !role || p.role === role);

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 print:max-w-none print:p-[10mm]">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-accent-ink">Player auction</p>
          <h1 className="mt-1 break-words text-3xl font-black tracking-tight sm:text-4xl">{name}</h1>
          <p className="mt-1 text-sm text-foreground/60">{players.length} confirmed players</p>
        </div>
        {players.length > 0 && <PrintButton fileName={`${name} players`} />}
      </div>

      <div className="mt-6 space-y-3 print:hidden">
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search name, city or #number"
          aria-label="Search players"
          className="w-full rounded-xl border border-foreground/15 bg-background px-4 py-2.5 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/30 sm:max-w-sm"
        />
        <div className="flex flex-wrap gap-2">
          {["", ...PLAYER_ROLES].map((r) => (
            <Chip key={r || "all"} active={role === r} onClick={() => setRole(r)}>
              {r ? PLAYER_ROLE_PLURALS[r] : "All players"} ({r ? found.filter((p) => p.role === r).length : found.length})
            </Chip>
          ))}
        </div>
        {categories.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-foreground/60">Category</span>
            {["", ...categories].map((c) => (
              <Chip key={c || "all"} active={category === c} onClick={() => setCategory(c)}>{c || "All"}</Chip>
            ))}
          </div>
        )}
      </div>

      {shown.length === 0 ? (
        <p className="mt-8 rounded-xl border border-foreground/10 px-4 py-12 text-center text-sm text-foreground/60">
          {players.length ? "No players match. Try another search or filter." : "No confirmed players yet. Please check again later."}
        </p>
      ) : (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-2 print:gap-2">
          {shown.map((p) => (
            <Card key={p.id} p={p} />
          ))}
        </ul>
      )}
    </main>
  );
}

function Card({ p }: { p: ListedPlayer }) {
  return (
    <li className="flex break-inside-avoid gap-4 rounded-2xl border border-foreground/10 p-3 shadow-sm print:shadow-none">
      <a href={p.photoUrl} target="_blank" rel="noopener" title="Open the photo" className="shrink-0">
        {/* eslint-disable-next-line @next/next/no-img-element -- uploaded photo */}
        <img src={p.photoUrl} alt={`Photo of ${p.name}`} loading="lazy" className="h-36 w-28 rounded-xl bg-foreground/5 object-cover print:h-24 print:w-20" />
      </a>
      <div className="min-w-0 flex-1 text-sm">
        <p className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
          {p.regNo !== null && <span title="Registration number" className="rounded-md bg-foreground px-1.5 py-0.5 tabular-nums text-background">#{p.regNo}</span>}
          <span className="rounded-full bg-accent/20 px-2 py-0.5 text-accent-ink">{p.role}</span>
          {p.category && <span className="rounded-full bg-foreground/10 px-2 py-0.5">{p.category}</span>}
        </p>
        <h2 className="mt-1.5 break-words text-lg font-black leading-tight">{p.name}</h2>
        {p.city && <p className="text-foreground/60">{p.city}</p>}
        <p className="mt-1.5">{[p.batting, p.bowling].filter(Boolean).join(" · ")}</p>
        {p.previousTeam && <p className="text-foreground/70">Played for {p.previousTeam}</p>}
        {p.achievements && <p className="mt-1 whitespace-pre-line break-words text-xs text-foreground/60">{p.achievements}</p>}
        <p className="mt-2 font-bold">
          {p.team ? (
            <span className="text-green-700 dark:text-green-400">{p.retainedAs ? `${RETAINED_LABELS[p.retainedAs]}, ${p.team}` : `Sold to ${p.team}`}</span>
          ) : (
            <>Base price <span className="tabular-nums text-accent-ink">{points(p.basePrice)}</span></>
          )}
        </p>
      </div>
    </li>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${active ? "border-accent bg-accent text-accent-foreground" : "border-foreground/15 hover:bg-foreground/5"}`}
    >
      {children}
    </button>
  );
}
