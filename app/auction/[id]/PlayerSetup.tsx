"use client";

import { useState, useTransition } from "react";
import type { AuctionCategory, AuctionPlayer, AuctionState } from "@/lib/auction";
import { MAX_CATEGORIES, RETAINED_AS, RETAINED_LABELS, type RetainedAs } from "@/lib/auction-rules";
import { points, regNoQuery } from "@/lib/tournament-options";
import { deleteCategory, retainPlayer, saveCategory, setPlayerPricing, type AuctionResult } from "../actions";
import { safely } from "./safely";

const input = "rounded-lg border border-foreground/15 bg-background px-2.5 py-1.5 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/30";
const gold = "rounded-lg bg-accent px-3 py-1.5 text-sm font-bold text-accent-foreground hover:bg-accent-hover disabled:opacity-50";
const plain = "rounded-lg border border-foreground/15 px-3 py-1.5 text-sm font-semibold hover:bg-foreground/5 disabled:opacity-50";

// "" is "not set" (null); anything else a number, NaN if it isn't one (the server then explains).
const price = (v: string) => (v.trim() ? Number(v) : null);

function useAction() {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const run = (fn: () => Promise<AuctionResult>, after?: () => void) =>
    start(async () => {
      const r = await safely(fn);
      setError(r?.error ?? "");
      if (!r) after?.();
    });
  return { pending, run, note: error && <p role="alert" className="text-sm font-medium text-danger">{error}</p> };
}

// Player categories, base prices, and players who go into a team without bidding. All optional.
export default function PlayerSetup({ s }: { s: AuctionState }) {
  return (
    <div className="space-y-6">
      <Categories s={s} />
      <Pricing s={s} />
      <Retain s={s} />
    </div>
  );
}

function Categories({ s }: { s: AuctionState }) {
  const { pending, run, note } = useAction();
  const [name, setName] = useState("");
  const [base, setBase] = useState("");
  const [most, setMost] = useState("");
  return (
    <section aria-label="Player categories" className="space-y-3">
      <div>
        <h3 className="text-sm font-bold">Player categories (optional)</h3>
        <p className="text-xs text-foreground/60">
          For example A, B and C, each with its own base price. Leave the price blank to use the auction&apos;s base price of {points(s.settings.basePrice)}. &ldquo;Most per team&rdquo; stops a team buying more
          than that many from the category; leave it blank for no limit.
        </p>
      </div>
      {s.categories.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {s.categories.map((c) => (
            <CategoryRow key={`${c.id}|${c.name}|${c.basePrice}|${c.maxPerTeam}`} s={s} c={c} />
          ))}
        </ul>
      )}
      {s.categories.length < MAX_CATEGORIES && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run(() => saveCategory(s.tournamentId, null, name, price(base), price(most)), () => {
              setName("");
              setBase("");
              setMost("");
            });
          }}
          className="flex flex-wrap items-center gap-2"
        >
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={30} required placeholder="Category, e.g. A" aria-label="Category name" className={`${input} w-40`} />
          <input value={base} onChange={(e) => setBase(e.target.value)} type="number" min={1} placeholder="Base price" aria-label="Category base price" className={`${input} w-32`} />
          <input value={most} onChange={(e) => setMost(e.target.value)} type="number" min={1} max={40} placeholder="Most per team" aria-label="Most per team from this category" className={`${input} w-36`} />
          <button type="submit" disabled={pending} className={gold}>+ Add category</button>
        </form>
      )}
      {note}
    </section>
  );
}

function CategoryRow({ s, c }: { s: AuctionState; c: AuctionCategory }) {
  const { pending, run, note } = useAction();
  const [name, setName] = useState(c.name);
  const [base, setBase] = useState(c.basePrice === null ? "" : String(c.basePrice));
  const [most, setMost] = useState(c.maxPerTeam === null ? "" : String(c.maxPerTeam));
  const changed = name.trim() !== c.name || price(base) !== c.basePrice || price(most) !== c.maxPerTeam;
  const count = s.players.filter((p) => p.categoryId === c.id).length;
  return (
    <li className="space-y-1 rounded-xl border border-foreground/10 p-2">
      <div className="flex items-center gap-2">
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={30} aria-label="Category name" className={`${input} w-24 font-bold`} />
        <input value={base} onChange={(e) => setBase(e.target.value)} type="number" min={1} placeholder={String(s.settings.basePrice)} aria-label={`Base price for ${c.name}`} className={`${input} w-24`} />
        <input value={most} onChange={(e) => setMost(e.target.value)} type="number" min={1} max={40} placeholder="No limit" title="Most per team" aria-label={`Most per team from ${c.name}`} className={`${input} w-24`} />
        {changed ? (
          <button type="button" disabled={pending} onClick={() => run(() => saveCategory(s.tournamentId, c.id, name, price(base), price(most)))} className={gold}>Save</button>
        ) : (
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              if (!count || confirm(`Remove category ${c.name}? Its ${count} players stay in the auction, without a category.`)) run(() => deleteCategory(s.tournamentId, c.id));
            }}
            className="rounded-md px-2 py-1 text-xs font-semibold text-danger hover:bg-danger/10"
          >
            Remove
          </button>
        )}
      </div>
      <p className="px-1 text-[11px] text-foreground/55">{count} {count === 1 ? "player" : "players"}</p>
      {note}
    </li>
  );
}

function Pricing({ s }: { s: AuctionState }) {
  const [q, setQ] = useState("");
  const no = regNoQuery(q);
  const list = s.players.filter((p) => p.status !== "sold" && (!q.trim() || (no !== null ? p.regNo === no : p.name.toLowerCase().includes(q.trim().toLowerCase()))));
  return (
    <section aria-label="Player base prices" className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold">Category and base price for each player (optional)</h3>
          <p className="text-xs text-foreground/60">Saved as you change them. A player&apos;s own base price is used instead of their category&apos;s.</p>
        </div>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or #no" aria-label="Search players to price" className={`${input} w-52`} />
      </div>
      <ul className="max-h-96 divide-y divide-foreground/10 overflow-y-auto rounded-xl border border-foreground/10">
        {list.map((p) => (
          <PriceRow key={`${p.id}|${p.categoryId}|${p.ownBase}`} s={s} p={p} />
        ))}
        {list.length === 0 && <li className="py-6 text-center text-sm text-foreground/60">No players here.</li>}
      </ul>
    </section>
  );
}

function PriceRow({ s, p }: { s: AuctionState; p: AuctionPlayer }) {
  const { pending, run, note } = useAction();
  const save = (categoryId: string | null, basePrice: number | null) => run(() => setPlayerPricing(s.tournamentId, p.id, { categoryId, basePrice }));
  const fallback = s.categories.find((c) => c.id === p.categoryId)?.basePrice ?? s.settings.basePrice;
  return (
    <li className="flex flex-wrap items-center gap-2 px-3 py-2">
      <p className="min-w-40 flex-1 text-sm">
        {p.regNo !== null && <span className="mr-1 text-xs font-bold tabular-nums text-foreground/50">#{p.regNo}</span>}
        <span className="font-semibold">{p.name}</span> <span className="text-xs text-foreground/50">{p.role}</span>
      </p>
      <select disabled={pending || s.categories.length === 0} value={p.categoryId ?? ""} onChange={(e) => save(e.target.value || null, p.ownBase)} aria-label={`Category for ${p.name}`} className={`${input} w-36`}>
        <option value="">No category</option>
        {s.categories.map((c) => (
          <option key={c.id} value={c.id}>{c.name}</option>
        ))}
      </select>
      <input
        type="number"
        min={1}
        disabled={pending}
        defaultValue={p.ownBase ?? ""}
        placeholder={String(fallback)}
        onBlur={(e) => {
          if (price(e.target.value) !== p.ownBase) save(p.categoryId, price(e.target.value));
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
        aria-label={`Base price for ${p.name}`}
        className={`${input} w-28`}
      />
      {note}
    </li>
  );
}

function Retain({ s }: { s: AuctionState }) {
  const { pending, run, note } = useAction();
  const [playerId, setPlayer] = useState("");
  const [teamId, setTeam] = useState("");
  const [as, setAs] = useState<RetainedAs>("captain");
  const [cost, setCost] = useState("0");
  const free = s.players.filter((p) => p.status !== "sold" && p.id !== s.currentId);
  const kept = s.players.filter((p) => p.retainedAs);
  return (
    <section aria-label="Captains and retained players" className="space-y-3">
      <div>
        <h3 className="text-sm font-bold">Captains and retained players (optional)</h3>
        <p className="text-xs text-foreground/60">They go straight into a team without bidding. The price comes out of the team&apos;s purse; use 0 if they cost nothing.</p>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(() => retainPlayer(s.tournamentId, playerId, { teamId, as, price: cost.trim() ? Number(cost) : NaN }), () => setPlayer(""));
        }}
        className="flex flex-wrap items-center gap-2"
      >
        <select required value={free.some((p) => p.id === playerId) ? playerId : ""} onChange={(e) => setPlayer(e.target.value)} aria-label="Player to add" className={`${input} w-56`}>
          <option value="">Choose a player</option>
          {free.map((p) => (
            <option key={p.id} value={p.id}>{p.regNo !== null ? `#${p.regNo} ` : ""}{p.name}</option>
          ))}
        </select>
        <select required value={teamId} onChange={(e) => setTeam(e.target.value)} aria-label="Team to add to" className={`${input} w-48`}>
          <option value="">Choose a team</option>
          {s.teams.map((t) => (
            <option key={t.id} value={t.id}>{t.name}</option>
          ))}
        </select>
        <select value={as} onChange={(e) => setAs(e.target.value as RetainedAs)} aria-label="Added as" className={input}>
          {RETAINED_AS.map((x) => (
            <option key={x} value={x}>{RETAINED_LABELS[x]}</option>
          ))}
        </select>
        <input type="number" min={0} required value={cost} onChange={(e) => setCost(e.target.value)} aria-label="Price in points" className={`${input} w-28`} />
        <button type="submit" disabled={pending} className={plain}>Add to team</button>
      </form>
      {note}
      {kept.length > 0 && (
        <p className="text-xs text-foreground/60">
          {kept.map((p) => `${p.name} (${RETAINED_LABELS[p.retainedAs!]}, ${s.teams.find((t) => t.id === p.teamId)?.name})`).join(" · ")}. To change one, use Edit under Squads.
        </p>
      )}
    </section>
  );
}
