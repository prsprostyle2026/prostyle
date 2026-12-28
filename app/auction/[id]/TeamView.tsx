"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import type { AuctionState } from "@/lib/auction";
import { points } from "@/lib/tournament-options";
import { RETAINED_LABELS, squadOf } from "@/lib/auction-rules";
import RoleBalance from "./RoleBalance";
import TeamLogo from "./TeamLogo";

// One team over the whole window: its purse and every player it has bought. Opened from a team's name
// or logo on the auction page and the big screen. It reads the auction state, so it stays up to date.
// A plain element, not <dialog>: the page can then go full screen while it's open.
export default function TeamView({ s, teamId, onClose }: { s: AuctionState; teamId: string; onClose: () => void }) {
  const t = s.teams.find((x) => x.id === teamId);
  const box = useRef<HTMLDivElement>(null);
  const close = useEffectEvent(onClose);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    box.current?.querySelector<HTMLElement>("[data-close]")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return close();
      if (e.key !== "Tab") return;
      // Keep the keyboard inside while the page behind is covered.
      const buttons = [...(box.current?.querySelectorAll<HTMLElement>("button") ?? [])];
      const edge = e.shiftKey ? buttons[0] : buttons[buttons.length - 1];
      if (document.activeElement === edge || !box.current?.contains(document.activeElement)) {
        e.preventDefault();
        (e.shiftKey ? buttons[buttons.length - 1] : buttons[0])?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      opener?.focus({ preventScroll: true });
    };
  }, []);

  if (!t) return null;
  const squad = squadOf(s, t.id);
  const needs = Math.max(0, s.settings.minSquad - t.squad);

  return (
    <div ref={box} role="dialog" aria-modal="true" aria-label={`${t.name}: players and purse`} className="fixed inset-0 z-[100] overflow-y-auto overscroll-contain bg-neutral-950 text-white">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top,rgba(212,161,42,0.22),transparent_55%)]" />
      <div className="relative mx-auto max-w-7xl px-4 py-5 sm:px-8 sm:py-8">
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {})}
            className="hidden rounded-lg border border-white/20 px-4 py-2 text-sm font-semibold hover:bg-white/10 sm:block"
          >
            Full screen
          </button>
          <button type="button" data-close onClick={onClose} className="rounded-lg bg-white px-4 py-2 text-sm font-bold text-neutral-950 hover:bg-white/85">
            Close ✕
          </button>
        </div>

        <header className="mt-4 flex flex-col items-center gap-4 text-center sm:flex-row sm:gap-8 sm:text-left">
          <TeamLogo name={t.name} url={t.logoUrl} size={144} className="ring-4 ring-gold" />
          <div className="min-w-0">
            <h2 className="break-words text-4xl font-black uppercase italic leading-none tracking-tight sm:text-6xl">{t.name}</h2>
            {t.ownerName && <p className="mt-3 text-lg text-white/70">Owner: {t.ownerName}</p>}
            <RoleBalance s={s} teamId={t.id} className="mt-3 justify-center gap-x-4 text-base text-white/80 sm:justify-start" />
          </div>
        </header>

        <dl className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Figure label="Purse left" value={points(t.purseLeft)} note={`of ${points(s.settings.purse)}`} strong />
          <Figure label="Spent" value={points(t.spent)} />
          <Figure label="Players" value={`${t.squad} / ${s.settings.maxSquad}`} note={needs ? `needs ${needs} more` : undefined} />
          <Figure label="Highest bid possible" value={t.full ? "Squad full" : points(t.maxBid)} />
        </dl>

        <h3 className="mt-8 text-sm font-black uppercase tracking-[0.25em] text-gold-light">Players bought ({squad.length})</h3>
        {squad.length === 0 ? (
          <p className="mt-3 rounded-2xl bg-white/5 px-4 py-12 text-center text-lg text-white/60">No players yet</p>
        ) : (
          <ol className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {squad.map((p) => (
              <li key={p.id} className="flex items-center gap-4 rounded-2xl bg-white/5 p-3 ring-1 ring-white/10">
                {/* eslint-disable-next-line @next/next/no-img-element -- private uploaded photo */}
                <img src={p.photoUrl} alt="" loading="lazy" className="h-20 w-20 shrink-0 rounded-xl object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="break-words text-lg font-bold leading-tight">
                    {p.regNo !== null && <span className="mr-1.5 text-white/50 tabular-nums">#{p.regNo}</span>}
                    {p.name}
                    {p.retainedAs && <span className="ml-2 rounded-full bg-gold px-2 py-0.5 align-middle text-[11px] font-black uppercase text-neutral-950">{RETAINED_LABELS[p.retainedAs]}</span>}
                  </p>
                  <p className="text-sm text-white/60">{p.role}</p>
                  <p className="mt-0.5 text-lg font-black tabular-nums text-gold-light">{points(p.price ?? 0)}</p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}

function Figure({ label, value, note, strong }: { label: string; value: string; note?: string; strong?: boolean }) {
  return (
    <div className={`rounded-2xl p-4 ring-1 ${strong ? "bg-gold text-neutral-950 ring-gold" : "bg-white/5 ring-white/10"}`}>
      <dt className={`text-[11px] font-bold uppercase tracking-[0.2em] ${strong ? "text-neutral-950/70" : "text-white/50"}`}>{label}</dt>
      <dd className="mt-1 text-2xl font-black tabular-nums sm:text-3xl">{value}</dd>
      {note && <dd className={`text-xs ${strong ? "text-neutral-950/70" : "text-white/50"}`}>{note}</dd>}
    </div>
  );
}
