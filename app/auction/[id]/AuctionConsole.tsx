"use client";

import { useMemo, useState, useTransition } from "react";
import type { AuctionPlayer, AuctionState, AuctionTeam } from "@/lib/auction";
import { PLAYER_ROLE_PLURALS, PLAYER_ROLES, points, regNoQuery } from "@/lib/tournament-options";
import { RETAINED_LABELS, SCREENS, SCREEN_LABELS, BREAK_TEXT_MAX, cantBid, squadOf, stepAt, type Screen } from "@/lib/auction-rules";
import { editResult, placeBid, putOnBlock, reopenBidding, sellPlayer, setClock, setScreen, showTeam, undoBid, undoResult, unsoldPlayer, withdrawPlayer, type AuctionResult } from "../actions";
import BidClock from "./BidClock";
import RoleBalance from "./RoleBalance";
import TeamLogo from "./TeamLogo";
import TeamView from "./TeamView";
import { safely } from "./safely";
import { useAwake, useKeys, useLive } from "./useLive";

type Run = (fn: () => Promise<AuctionResult>, after?: () => void) => void;

// The auctioneer's screen: put players on the block, record each team's bid, then sold or unsold.
// It also asks for news itself, because owners may be bidding from their phones.
export default function AuctionConsole({ s: initial }: { s: AuctionState }) {
  const { s, status, offset } = useLive(initial, `/auction/${initial.tournamentId}/state`, 1500);
  useAwake();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [viewing, setViewing] = useState<string | null>(null); // team shown full screen
  const run: Run = (fn, after) =>
    start(async () => {
      const r = await safely(fn);
      setError(r?.error ?? "");
      if (!r) after?.();
    });

  const current = s.players.find((p) => p.id === s.currentId) ?? null;
  const available = s.players.filter((p) => p.status === "available");
  const unsold = s.players.filter((p) => p.status === "unsold");
  const sold = s.players.filter((p) => p.status === "sold");

  return (
    <>
    {viewing && <TeamView s={s} teamId={viewing} onClose={() => setViewing(null)} />}
    <div className="mt-6 space-y-8">
      <Progress total={s.players.length} sold={sold.length} unsold={unsold.length} />
      {status !== "ok" && (
        <p role="alert" className="rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm font-semibold text-danger">
          No connection to the server. What you see may be out of date. If this doesn&apos;t clear, reload the page.
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm font-semibold text-danger">
          {error}
        </p>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        {current ? (
          <Block key={current.id} s={s} current={current} pending={pending} run={run} offset={offset} />
        ) : (
          <div className="space-y-6">
            <NextPlayer s={s} available={available} unsold={unsold} pending={pending} run={run} />
            <ScreenChoice s={s} pending={pending} run={run} />
          </div>
        )}
        <Purses s={s} pending={pending} run={run} />
      </div>

      <Squads s={s} pending={pending} run={run} onOpen={setViewing} />
    </div>
    </>
  );
}

function Progress({ total, sold, unsold }: { total: number; sold: number; unsold: number }) {
  const pct = (n: number) => (total ? `${(n / total) * 100}%` : "0%");
  return (
    <div className="rounded-2xl border border-foreground/10 p-4 shadow-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
        <p className="font-bold">Auction progress</p>
        <p className="text-foreground/60">
          <span className="font-semibold text-green-700 dark:text-green-400">{sold} sold</span> · {unsold} unsold · {total - sold - unsold} to go
        </p>
      </div>
      <div className="mt-2 flex h-2.5 overflow-hidden rounded-full bg-foreground/10">
        <div className="bg-green-600" style={{ width: pct(sold) }} />
        <div className="bg-foreground/30" style={{ width: pct(unsold) }} />
      </div>
    </div>
  );
}

// The player on the block, the bid, a button per team, and sold / unsold.
function Block({ s, current, pending, run, offset }: { s: AuctionState; current: AuctionPlayer; pending: boolean; run: Run; offset: number | null }) {
  const [custom, setCustom] = useState("");
  const id = s.tournamentId;
  const leader = s.bid ? s.teams.find((t) => t.id === s.bid!.teamId) ?? null : null;
  const customBid = custom ? Number(custom) : undefined;
  const bidAmount = customBid ?? s.nextBid;
  const seen = s.bid?.amount ?? null; // the highest bid these buttons were drawn with
  const category = s.categories.find((c) => c.id === current.categoryId);
  const bidFor = (t: AuctionTeam) => run(() => placeBid(id, current.id, t.id, bidAmount), () => setCustom(""));
  const sell = () => {
    if (seen !== null && (!s.settings.confirm || confirm(`Sell ${current.name} to ${leader?.name} for ${points(seen)}?`))) run(() => sellPlayer(id, current.id, seen));
  };
  const markUnsold = () => {
    if (!s.settings.confirm || confirm(`Mark ${current.name} unsold?${s.bid ? " The bids will be cleared." : ""}`)) run(() => unsoldPlayer(id, current.id, seen));
  };
  const undo = () => {
    if (seen !== null) run(() => undoBid(id, current.id, seen));
  };
  useKeys((key) => {
    if (pending) return;
    const t = /^[0-9]$/.test(key) ? s.teams[(Number(key) || 10) - 1] : undefined;
    if (t) {
      if (!cantBid(s, t, bidAmount)) bidFor(t);
    } else if (key === "s") sell();
    else if (key === "x") markUnsold();
    else if (key === "u") undo();
    else if (key === "c") run(() => setClock(id, true));
  });

  return (
    <section aria-label="Player on the block" className="overflow-hidden rounded-2xl border border-foreground/10 shadow-lg">
      <div className="relative bg-neutral-950 p-5 text-white sm:p-6">
        <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(212,161,42,0.25),transparent_60%)]" />
        <div className="relative grid gap-6 md:grid-cols-[12rem_1fr]">
          {/* eslint-disable-next-line @next/next/no-img-element -- private uploaded photo */}
          <img src={current.photoUrl} alt={`Photo of ${current.name}`} className="aspect-[4/5] w-40 rounded-2xl object-cover ring-2 ring-gold/60 md:w-full" />
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-red-600 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-widest">On the block</span>
              {current.regNo !== null && <RegNo n={current.regNo} dark />}
              <span className="rounded-full bg-gold px-2.5 py-0.5 text-[10px] font-black uppercase tracking-widest text-neutral-950">{current.role}</span>
              {category && <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest">{category.name}</span>}
              {current.status === "unsold" && <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest">2nd round</span>}
            </p>
            <h2 className="mt-3 text-3xl font-black uppercase italic leading-none tracking-tight sm:text-4xl">{current.name}</h2>
            <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              {current.batting && <Stat label="Batting">{current.batting}</Stat>}
              {current.bowling && <Stat label="Bowling">{current.bowling}</Stat>}
              {current.city && <Stat label="City">{current.city}</Stat>}
              {current.previousTeam && <Stat label="Team">{current.previousTeam}</Stat>}
            </dl>
            {current.achievements && <p className="mt-3 line-clamp-3 whitespace-pre-line text-sm text-white/70">{current.achievements}</p>}
            <div className="mt-5 flex flex-wrap items-center gap-4 rounded-xl bg-white/5 p-4 ring-1 ring-white/10">
              {leader ? <TeamLogo name={leader.name} url={leader.logoUrl} size={52} /> : null}
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-gold-light">{s.bid ? "Current bid" : "Base price"}</p>
                <p className="text-4xl font-black tabular-nums leading-tight">{points(s.bid?.amount ?? current.basePrice)}</p>
                <p className="truncate text-sm font-semibold text-white/80">{leader ? leader.name : "Waiting for the first bid"}</p>
              </div>
              {s.settings.timer > 0 && (
                <div className="ml-auto space-y-2">
                  <BidClock s={s} offset={offset} />
                  {s.timerFrom === null && <p className="text-xs font-bold text-white/60">Clock stopped</p>}
                  <div className="flex gap-2">
                    <button type="button" disabled={pending} onClick={() => run(() => setClock(id, true))} className="rounded-md border border-white/20 px-2 py-1 text-xs font-semibold hover:bg-white/10">
                      {s.timerFrom === null ? "Start clock" : "Restart clock"}
                    </button>
                    {s.timerFrom !== null && (
                      <button type="button" disabled={pending} onClick={() => run(() => setClock(id, false))} className="rounded-md border border-white/20 px-2 py-1 text-xs font-semibold hover:bg-white/10">
                        Stop
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-4 bg-background p-5 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <p className="text-sm font-bold">
            Tap the bidding team · {customBid ? "custom" : "next"} bid <span className="tabular-nums text-accent-ink">{points(bidAmount)}</span>
          </p>
          <div className="flex flex-wrap items-center gap-2">
          {[1, 2, 5].map((n) => s.nextBid + n * stepAt(s.settings, s.nextBid)).map((jump) => (
            <button
              key={jump}
              type="button"
              aria-pressed={customBid === jump}
              title={`Jump the bid to ${points(jump)}`}
              onClick={() => setCustom(customBid === jump ? "" : String(jump))}
              className={`rounded-full border px-3 py-1 text-xs font-bold tabular-nums ${customBid === jump ? "border-accent bg-accent text-accent-foreground" : "border-foreground/15 hover:bg-foreground/5"}`}
            >
              {jump.toLocaleString("en-IN")}
            </button>
          ))}
          <label className="flex items-center gap-2 text-xs font-semibold text-foreground/70">
            Custom bid
            <input
              type="number"
              min={s.nextBid}
              step={1}
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              placeholder={String(s.nextBid)}
              className="w-28 rounded-lg border border-foreground/15 bg-background px-2 py-1.5 text-sm outline-none focus:border-accent"
            />
          </label>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 2xl:grid-cols-4">
          {s.teams.map((t, i) => {
            const leading = s.bid?.teamId === t.id;
            const why = cantBid(s, t, bidAmount);
            return (
              <button
                key={t.id}
                type="button"
                disabled={pending || why !== ""}
                onClick={() => bidFor(t)}
                className={`relative flex items-center gap-3 rounded-xl border-2 p-3 text-left transition disabled:cursor-not-allowed ${
                  leading
                    ? "border-green-600 bg-green-600/10"
                    : "border-foreground/10 bg-background hover:-translate-y-0.5 hover:border-accent hover:shadow-md disabled:opacity-45 disabled:hover:translate-y-0 disabled:hover:shadow-none"
                }`}
              >
                {i < 10 && <kbd className="absolute right-1.5 top-1.5 hidden rounded border border-foreground/15 px-1 text-[10px] font-bold text-foreground/50 lg:block">{(i + 1) % 10}</kbd>}
                <TeamLogo name={t.name} url={t.logoUrl} size={40} />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-bold">{t.name}</span>
                  <span className="block text-[11px] text-foreground/60">{points(t.purseLeft)} · {t.squad}/{s.settings.maxSquad}</span>
                  <span className={`block text-xs font-bold ${leading ? "text-green-700 dark:text-green-400" : why ? "text-danger" : "text-accent-ink"}`}>
                    {why || `Bid ${points(bidAmount)}`}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap gap-2 border-t border-foreground/10 pt-4">
          <button
            type="button"
            disabled={pending || !s.bid}
            onClick={sell}
            className="flex-1 rounded-xl bg-green-600 px-6 py-3.5 text-base font-black uppercase tracking-wider text-white shadow-md shadow-green-600/20 hover:bg-green-700 disabled:opacity-40 sm:flex-none"
          >
            Sold{leader ? ` to ${leader.name}` : ""}
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={markUnsold}
            className="rounded-xl bg-neutral-800 px-5 py-3.5 text-sm font-black uppercase tracking-wider text-white hover:bg-neutral-700 disabled:opacity-40"
          >
            Unsold
          </button>
          <button
            type="button"
            disabled={pending || !s.bid}
            onClick={undo}
            className="rounded-xl border border-foreground/15 px-4 py-3.5 text-sm font-semibold hover:bg-foreground/5 disabled:opacity-40"
          >
            Undo last bid
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              if (confirm(`Take ${current.name} off the block without a result?`)) run(() => withdrawPlayer(id, current.id, seen));
            }}
            className="rounded-xl px-4 py-3.5 text-sm font-semibold text-foreground/60 hover:bg-foreground/5 disabled:opacity-40"
          >
            Take off block
          </button>
        </div>
        <p className="hidden text-xs text-foreground/55 lg:block">Keyboard: 1 to 9 (0 for the 10th) bid for a team · S sold · X unsold · U undo last bid · C restart clock</p>
      </div>
    </section>
  );
}

function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/50">{label}</dt>
      <dd className="truncate font-semibold">{children}</dd>
    </div>
  );
}

// Every team's purse at a glance. Clicking a team puts its purse and players on the live screens, and again takes it off.
function Purses({ s, pending, run }: { s: AuctionState; pending: boolean; run: Run }) {
  const sorted = [...s.teams].sort((a, b) => b.purseLeft - a.purseLeft);
  return (
    <aside aria-label="Team purses" className="h-fit rounded-2xl border border-foreground/10 p-4 shadow-sm">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-foreground/60">Purse left</p>
      <p className="mt-1 text-xs text-foreground/55">Click a team to show it on the live screens. Click again to take it off.</p>
      <ul className="mt-2 space-y-1">
        {sorted.map((t) => {
          const showing = s.showTeamId === t.id;
          return (
          <li key={t.id}>
            <button
              type="button"
              disabled={pending}
              aria-pressed={showing}
              onClick={() => run(() => showTeam(s.tournamentId, showing ? null : t.id))}
              title={showing ? `Take ${t.name} off the live screens` : `Show ${t.name} on the live screens`}
              className={`-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-lg px-2 py-1.5 text-left ${showing ? "bg-accent/10 ring-2 ring-accent" : "hover:bg-foreground/5"}`}
            >
            <TeamLogo name={t.name} url={t.logoUrl} size={32} />
            <span className="block min-w-0 flex-1">
              <span className="flex items-baseline justify-between gap-2 text-sm">
                <span className="truncate font-semibold">{t.name}</span>
                <span className="shrink-0 font-bold tabular-nums">{points(t.purseLeft)}</span>
              </span>
              <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-foreground/10">
                <span className="block h-full rounded-full bg-accent" style={{ width: `${Math.max(0, (t.purseLeft / t.purse) * 100)}%` }} />
              </span>
              <span className="mt-0.5 block text-[11px] text-foreground/55">
                {t.squad}/{s.settings.maxSquad} players{t.squad < s.settings.minSquad ? ` · needs ${s.settings.minSquad - t.squad} more` : ""}
              </span>
              <RoleBalance s={s} teamId={t.id} className="text-[11px] text-foreground/55" />
              {showing && <span className="mt-0.5 block text-xs font-bold text-accent-ink">On the live screens now</span>}
            </span>
            </button>
          </li>
          );
        })}
      </ul>
    </aside>
  );
}

function NextPlayer({ s, available, unsold, pending, run }: {
  s: AuctionState;
  available: AuctionPlayer[];
  unsold: AuctionPlayer[];
  pending: boolean;
  run: Run;
}) {
  const [role, setRole] = useState("");
  const [cat, setCat] = useState("");
  const [q, setQ] = useState("");
  const [showUnsold, setShowUnsold] = useState(false);
  const [byNo, setByNo] = useState("");
  const list = showUnsold ? unsold : available;
  const category = s.categories.some((c) => c.id === cat) ? cat : ""; // it may have been removed
  const shown = useMemo(() => {
    const no = regNoQuery(q);
    return list.filter((p) => (!role || p.role === role) && (!category || p.categoryId === category) && (!q || (no !== null ? p.regNo === no : p.name.toLowerCase().includes(q.toLowerCase()))));
  }, [list, role, category, q]);
  // The random buttons pick from the chosen type and category too.
  const matches = (p: AuctionPlayer) => (!role || p.role === role) && (!category || p.categoryId === category);
  const [nAvailable, nUnsold] = [available.filter(matches).length, unsold.filter(matches).length];
  const only = { role: role || undefined, categoryId: category || undefined };
  const what = [s.categories.find((c) => c.id === category)?.name, role].filter(Boolean).join(" ") || "player";
  const random = (pool: "available" | "unsold") => run(() => putOnBlock(s.tournamentId, null, pool, only));
  const inOrder = () => run(() => putOnBlock(s.tournamentId, null, "available", only, "next"));
  useKeys((key) => {
    if (!pending && key === "n" && nAvailable > 0) random("available");
  });
  // Put up a player by registration number, the way they're usually called out.
  const putUpByNo = () => {
    const no = regNoQuery(byNo);
    const p = no === null ? undefined : s.players.find((x) => x.regNo === no);
    if (!p) return alert(no === null ? "Type a registration number, e.g. 12." : `No confirmed player has registration number #${no}.`);
    if (p.status === "sold") return alert(`#${no} ${p.name} is already sold.`);
    run(() => putOnBlock(s.tournamentId, p.id), () => setByNo(""));
  };
  const last = s.players.find((p) => p.id === s.lastResultId);
  const lastTeam = last?.teamId ? s.teams.find((t) => t.id === last.teamId) : null;

  return (
    <section aria-label="Next player" className="space-y-5 rounded-2xl border border-foreground/10 p-5 shadow-sm sm:p-6">
      {last && (
        <div className={`flex flex-wrap items-center gap-3 rounded-xl px-4 py-3 text-sm ${last.status === "sold" ? "bg-green-600/10" : "bg-foreground/5"}`}>
          {lastTeam && <TeamLogo name={lastTeam.name} url={lastTeam.logoUrl} size={32} />}
          <p>
            <span className="text-foreground/60">Last:</span> <span className="font-bold">{last.name}</span>{" "}
            {last.status === "sold" ? (
              <>sold to <span className="font-semibold">{lastTeam?.name}</span> for <span className="font-bold tabular-nums">{points(last.price ?? 0)}</span></>
            ) : (
              "unsold"
            )}
          </p>
          {!last.retainedAs && (
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                if (last.status === "unsold") run(() => putOnBlock(s.tournamentId, last.id));
                else if (confirm(`Take back the sale of ${last.name} and carry on bidding?`)) run(() => reopenBidding(s.tournamentId, last.id));
              }}
              className="ml-auto rounded-lg border border-foreground/20 px-3 py-1.5 text-xs font-bold hover:bg-foreground/5 disabled:opacity-40"
            >
              {last.status === "sold" ? "Undo sale, reopen bidding" : "Put up again"}
            </button>
          )}
        </div>
      )}
      <div>
        <h2 className="text-lg font-bold">Next player</h2>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-foreground/60">Auction by type</span>
          {["", ...PLAYER_ROLES].map((r) => (
            <Chip key={r || "all"} active={role === r} onClick={() => setRole(r)}>
              {r ? PLAYER_ROLE_PLURALS[r] : "All types"}
            </Chip>
          ))}
        </div>
        {s.categories.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-foreground/60">Category</span>
            {[{ id: "", name: "All" }, ...s.categories].map((c) => (
              <Chip key={c.id || "all"} active={category === c.id} onClick={() => setCat(c.id)}>{c.name}</Chip>
            ))}
          </div>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={pending || nAvailable === 0}
            title="Keyboard: N"
            onClick={() => random("available")}
            className="rounded-xl bg-accent px-5 py-3 text-sm font-black uppercase tracking-wider text-accent-foreground shadow-md shadow-accent/20 hover:bg-accent-hover disabled:opacity-40"
          >
            Random {what} ({nAvailable} left)
          </button>
          <button
            type="button"
            disabled={pending || nAvailable === 0}
            onClick={inOrder}
            title="The lowest registration number not auctioned yet"
            className="rounded-xl border border-foreground/15 px-4 py-3 text-sm font-bold hover:bg-foreground/5 disabled:opacity-40"
          >
            Next in order
          </button>
          <button
            type="button"
            disabled={pending || nUnsold === 0}
            onClick={() => random("unsold")}
            className="rounded-xl border border-foreground/15 px-4 py-3 text-sm font-bold hover:bg-foreground/5 disabled:opacity-40"
          >
            Random unsold ({nUnsold})
          </button>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            putUpByNo();
          }}
          className="mt-3 flex max-w-sm items-center gap-2"
        >
          <label className="flex flex-1 items-center gap-2 rounded-xl border border-foreground/15 bg-background px-3 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/30">
            <span className="text-lg font-black text-foreground/40">#</span>
            <input
              value={byNo}
              onChange={(e) => setByNo(e.target.value)}
              inputMode="numeric"
              placeholder="Registration number"
              aria-label="Registration number"
              className="min-w-0 flex-1 bg-transparent py-2.5 text-sm font-semibold outline-none"
            />
          </label>
          <button type="submit" disabled={pending || !byNo.trim()} className="rounded-xl bg-foreground px-4 py-2.5 text-sm font-bold text-background hover:opacity-85 disabled:opacity-40">
            Put up
          </button>
        </form>
        {available.length === 0 && unsold.length === 0 && (
          <p className="mt-3 text-sm font-semibold text-green-700 dark:text-green-400">Every player has been sold. The auction is complete. Choose All squads below to show the final squads on the big screen.</p>
        )}
      </div>

      <div className="space-y-3 border-t border-foreground/10 pt-4">
        <p className="text-sm font-bold">Or pick a player</p>
        <div className="flex flex-wrap items-center gap-2">
          <Chip active={!showUnsold} onClick={() => setShowUnsold(false)}>Not auctioned ({available.length})</Chip>
          <Chip active={showUnsold} onClick={() => setShowUnsold(true)}>Unsold ({unsold.length})</Chip>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name or #no"
            aria-label="Search players"
            className="min-w-40 flex-1 rounded-lg border border-foreground/15 bg-background px-3 py-1.5 text-sm outline-none focus:border-accent sm:max-w-xs"
          />
        </div>
        {shown.length === 0 ? (
          <p className="py-6 text-center text-sm text-foreground/60">No players here.</p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2 2xl:grid-cols-3">
            {shown.map((p) => (
              <li key={p.id} className="flex items-center gap-3 rounded-xl border border-foreground/10 p-2 transition hover:border-accent/50">
                {/* eslint-disable-next-line @next/next/no-img-element -- private uploaded photo */}
                <img src={p.photoUrl} alt="" loading="lazy" className="h-12 w-12 shrink-0 rounded-full object-cover" />
                <div className="min-w-0 flex-1 text-sm">
                  <p className="truncate font-bold">
                    {p.regNo !== null && <RegNo n={p.regNo} />} {p.name}
                  </p>
                  <p className="truncate text-xs text-foreground/60">
                    {[p.role, s.categories.find((c) => c.id === p.categoryId)?.name, points(p.basePrice)].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => run(() => putOnBlock(s.tournamentId, p.id))}
                  className="shrink-0 rounded-lg bg-foreground px-3 py-1.5 text-xs font-bold text-background hover:opacity-85 disabled:opacity-40"
                >
                  Put up
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

// What the big screen shows while nobody is on the block. The next player always brings back the live auction.
function ScreenChoice({ s, pending, run }: { s: AuctionState; pending: boolean; run: Run }) {
  const [text, setText] = useState(s.breakText);
  const show = (x: Screen) => run(() => setScreen(s.tournamentId, x, x === "break" ? text : undefined));
  return (
    <section aria-label="Big screen" className="space-y-3 rounded-2xl border border-foreground/10 p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-2 text-sm font-bold">Show on the big screen</h2>
        {SCREENS.map((x) => (
          <button
            key={x}
            type="button"
            disabled={pending}
            onClick={() => show(x)}
            aria-pressed={s.screen === x}
            className={`rounded-full border px-3 py-1 text-xs font-semibold transition disabled:opacity-50 ${s.screen === x ? "border-accent bg-accent text-accent-foreground" : "border-foreground/15 hover:bg-foreground/5"}`}
          >
            {SCREEN_LABELS[x]}
          </button>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          show("break");
        }}
        className="flex max-w-xl gap-2"
      >
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={BREAK_TEXT_MAX}
          placeholder="Break message, e.g. Tea break, back at 3:00"
          aria-label="Break message"
          className="min-w-0 flex-1 rounded-lg border border-foreground/15 bg-background px-3 py-1.5 text-sm outline-none focus:border-accent"
        />
        <button type="submit" disabled={pending} className="rounded-lg border border-foreground/15 px-3 py-1.5 text-xs font-bold hover:bg-foreground/5 disabled:opacity-50">
          {s.screen === "break" ? "Update message" : "Start break"}
        </button>
      </form>
    </section>
  );
}

// Each team's buys, and the unsold players. Any result can be edited or sent back to the pool.
function Squads({ s, pending, run, onOpen }: { s: AuctionState; pending: boolean; run: Run; onOpen: (teamId: string) => void }) {
  const [editing, setEditing] = useState<string | null>(null);
  const unsold = s.players.filter((p) => p.status === "unsold");
  const row = (p: AuctionPlayer) =>
    editing === p.id ? (
      <li key={p.id}>
        <ResultEditor s={s} p={p} pending={pending} run={run} onClose={() => setEditing(null)} />
      </li>
    ) : (
      <li key={p.id} className="flex items-center gap-2 py-1.5">
        {/* eslint-disable-next-line @next/next/no-img-element -- private uploaded photo */}
        <img src={p.photoUrl} alt="" loading="lazy" className="h-8 w-8 shrink-0 rounded-full object-cover" />
        <span className="min-w-0 flex-1 truncate text-sm">
          {p.regNo !== null && <span className="mr-1 text-xs font-bold tabular-nums text-foreground/50">#{p.regNo}</span>}
          <span className="font-semibold">{p.name}</span> <span className="text-xs text-foreground/50">{p.role}</span>
          {p.retainedAs && <span className="ml-1 text-xs font-bold text-accent-ink">{RETAINED_LABELS[p.retainedAs]}</span>}
        </span>
        {p.status === "sold" && <span className="text-sm font-bold tabular-nums">{points(p.price ?? 0)}</span>}
        <button type="button" disabled={pending} onClick={() => setEditing(p.id)} className="rounded-md px-2 py-1 text-xs font-semibold text-accent-ink hover:bg-accent/10">
          Edit
        </button>
      </li>
    );

  return (
    <section aria-label="Squads" className="space-y-4">
      <h2 className="text-xl font-black tracking-tight">Squads</h2>
      <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {s.teams.map((t) => {
          const squad = squadOf(s, t.id);
          return (
            <li key={t.id} className="overflow-hidden rounded-2xl border border-foreground/10 shadow-sm">
              <div className="flex items-center gap-3 border-b border-foreground/10 bg-foreground/[0.03] p-3">
                <button type="button" onClick={() => onOpen(t.id)} title={`See ${t.name}'s players full screen`} className="group flex min-w-0 flex-1 items-center gap-3 text-left">
                  <TeamLogo name={t.name} url={t.logoUrl} size={44} />
                  <span className="block min-w-0 flex-1">
                    <span className="block truncate font-bold group-hover:text-accent-ink group-hover:underline">{t.name}</span>
                    <span className="block truncate text-xs text-foreground/60">{t.ownerName || "No owner"}</span>
                  </span>
                </button>
                <div className="text-right">
                  <p className="text-sm font-black tabular-nums">{points(t.purseLeft)}</p>
                  <p className="text-[11px] text-foreground/55">{t.squad}/{s.settings.maxSquad} · spent {points(t.spent)}</p>
                </div>
              </div>
              <ol className="divide-y divide-foreground/5 px-3 py-1">
                {squad.length ? squad.map(row) : <li className="py-4 text-center text-xs text-foreground/50">No players yet</li>}
              </ol>
            </li>
          );
        })}
      </ul>
      {unsold.length > 0 && (
        <div className="rounded-2xl border border-foreground/10 p-4 shadow-sm">
          <p className="text-sm font-bold">Unsold ({unsold.length})</p>
          <ol className="mt-1 grid gap-x-6 divide-y divide-foreground/5 md:grid-cols-2 md:divide-y-0">{unsold.map(row)}</ol>
        </div>
      )}
    </section>
  );
}

// Change a result: sold (to which team, for how much) or unsold, or send the player back to the pool.
function ResultEditor({ s, p, pending, run, onClose }: { s: AuctionState; p: AuctionPlayer; pending: boolean; run: Run; onClose: () => void }) {
  const [status, setStatus] = useState<"sold" | "unsold">(p.status === "sold" ? "sold" : "unsold");
  const [teamId, setTeamId] = useState(p.teamId ?? s.teams[0]?.id ?? "");
  const [price, setPrice] = useState(String(p.price ?? p.basePrice));
  const team: AuctionTeam | undefined = s.teams.find((t) => t.id === teamId);
  return (
    <div className="my-2 space-y-3 rounded-xl border border-accent/50 bg-accent/5 p-3 text-sm">
      <p className="font-bold">{p.regNo !== null && `#${p.regNo} `}{p.name}</p>
      <div className="inline-flex rounded-lg border border-foreground/15 p-0.5">
        {(["sold", "unsold"] as const).map((x) => (
          <button
            key={x}
            type="button"
            onClick={() => setStatus(x)}
            aria-pressed={status === x}
            className={`rounded-md px-3 py-1 text-xs font-bold uppercase tracking-wider ${status === x ? (x === "sold" ? "bg-green-600 text-white" : "bg-neutral-800 text-white") : "text-foreground/60"}`}
          >
            {x}
          </button>
        ))}
      </div>
      {status === "sold" && (
        <div className="grid grid-cols-[1fr_7rem] gap-2">
          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-foreground/60">Team</span>
            <select value={teamId} onChange={(e) => setTeamId(e.target.value)} className="w-full rounded-lg border border-foreground/15 bg-background px-2 py-1.5 text-sm">
              {s.teams.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-foreground/60">Price (pts)</span>
            <input type="number" min={p.retainedAs ? 0 : 1} value={price} onChange={(e) => setPrice(e.target.value)} className="w-full rounded-lg border border-foreground/15 bg-background px-2 py-1.5 text-sm" />
          </label>
          {team && <p className="col-span-2 text-[11px] text-foreground/55">{team.name}: {points(team.purseLeft)} left, {team.squad}/{s.settings.maxSquad} players.</p>}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() => run(() => editResult(s.tournamentId, p.id, { status, teamId, price: Number(price) }), onClose)}
          className="rounded-lg bg-accent px-3 py-1.5 text-xs font-bold text-accent-foreground hover:bg-accent-hover disabled:opacity-50"
        >
          Save
        </button>
        <button type="button" onClick={onClose} className="rounded-lg border border-foreground/15 px-3 py-1.5 text-xs font-semibold hover:bg-foreground/5">
          Cancel
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            if (confirm(`Send ${p.name} back to the pool? They'll be auctioned again.`)) run(() => undoResult(s.tournamentId, p.id), onClose);
          }}
          className="ml-auto rounded-lg px-3 py-1.5 text-xs font-semibold text-danger hover:bg-danger/10 disabled:opacity-50"
        >
          Back to pool
        </button>
      </div>
    </div>
  );
}

function RegNo({ n, dark }: { n: number; dark?: boolean }) {
  return (
    <span
      title="Registration number"
      className={`inline-block rounded-md px-1.5 py-0.5 align-middle text-[11px] font-black tabular-nums ${dark ? "bg-white text-neutral-950" : "bg-foreground text-background"}`}
    >
      #{n}
    </span>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${active ? "border-accent bg-accent text-accent-foreground" : "border-foreground/15 hover:bg-foreground/5"}`}
    >
      {children}
    </button>
  );
}
