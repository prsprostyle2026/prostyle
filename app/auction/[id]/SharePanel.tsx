"use client";

import { useActionState, useState, useTransition } from "react";
import { shrinkFormImages } from "@/app/components/shrinkImage";
import { openWhatsApp, publicBase } from "@/app/components/whatsapp";
import type { AuctionState } from "@/lib/auction";
import { IMAGE_TYPES } from "@/lib/tournament-options";
import { renewBidLink, saveSponsor, setSharing } from "../actions";
import { safely } from "./safely";

const plain = "rounded-lg border border-foreground/15 px-3 py-1.5 text-xs font-semibold hover:bg-foreground/5 disabled:opacity-50";

// Links for people outside the staff app: the list of players, the public live page, and each owner's private bidding page.
// All are off until switched on here. Also the sponsor's logo.
export default function SharePanel({ s, bidPaths, siteUrl }: { s: AuctionState; bidPaths: Record<string, string>; siteUrl: string }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState("");
  const [sponsor, saveLogo, saving] = useActionState(
    async (prev: Awaited<ReturnType<typeof saveSponsor>>, fd: FormData): ReturnType<typeof saveSponsor> =>
      safely(async () => saveSponsor(s.tournamentId, prev, await shrinkFormImages(fd, ["sponsor"], 1000)), 60),
    undefined,
  );
  const toggle = (what: "players" | "public" | "owners", on: boolean) => start(async () => setMsg((await safely(() => setSharing(s.tournamentId, what, on)))?.error ?? ""));
  const link = (path: string) => (publicBase(siteUrl) ?? window.location.origin) + path;
  const copy = async (path: string) => {
    try {
      await navigator.clipboard.writeText(link(path));
      setMsg("Link copied.");
    } catch {
      window.prompt("Copy this link:", link(path));
    }
  };
  const whatsapp = (phone: string, text: string, path: string) => {
    const base = publicBase(siteUrl);
    if (!base) return setMsg("Phones can't open links to this computer. Use the live website, or set SITE_URL to its address.");
    openWhatsApp(phone, `${text}\n${base}${path}`);
  };
  const live = `/live/${s.tournamentId}`;
  const overlay = `${live}/overlay`;
  const list = `/players/${s.tournamentId}`;

  return (
    <div className="space-y-6">
      <section aria-label="Player list" className="space-y-2">
        <Toggle on={s.playerList} disabled={pending} onChange={(on) => toggle("players", on)} label="Player list for owners, before the auction">
          Anyone with the link can see the confirmed players without signing in: photo, name, city, playing details, category and base price. Never phone numbers, dates of birth or documents.
        </Toggle>
        {s.playerList && (
          <div className="flex flex-wrap gap-2 pl-7">
            <button type="button" onClick={() => copy(list)} className={plain}>Copy link</button>
            <button type="button" onClick={() => whatsapp("", `Players in the ${s.tournamentName} auction. Have a look before you come:`, list)} className={plain}>Share on WhatsApp</button>
            <a href={list} target="_blank" rel="noopener" className={plain}>Open ↗</a>
          </div>
        )}
      </section>

      <section aria-label="Public live page" className="space-y-2">
        <Toggle on={s.publicLive} disabled={pending} onChange={(on) => toggle("public", on)} label="Public live page">
          Anyone with the link can follow the auction on their phone, without signing in. It shows players&apos; names, photos, city and playing details, but never phone numbers or documents.
        </Toggle>
        {s.publicLive && (
          <div className="flex flex-wrap gap-2 pl-7">
            <button type="button" onClick={() => copy(live)} className={plain}>Copy link</button>
            <button type="button" onClick={() => whatsapp("", `Follow the ${s.tournamentName} player auction live:`, live)} className={plain}>Share on WhatsApp</button>
            <a href={live} target="_blank" rel="noopener" className={plain}>Open ↗</a>
          </div>
        )}
      </section>

      <section aria-label="YouTube live overlay" className="space-y-2 pl-7">
        <p className="text-sm font-bold">YouTube live overlay</p>
        <p className="max-w-3xl text-xs text-foreground/60">
          The player, bid, clock and team purses as see-through graphics over your camera, for OBS Studio and other streaming software that can add a web page.
          {!s.publicLive && " Switch on the public live page above to use it."}
        </p>
        {s.publicLive && (
          <>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => copy(overlay)} className={plain}>Copy overlay link</button>
              <a href={overlay} target="_blank" rel="noopener" className={plain}>Open ↗</a>
            </div>
            <ol className="max-w-3xl list-decimal space-y-0.5 pl-4 text-xs text-foreground/60">
              <li>In OBS, add a Browser source above your camera and paste the link.</li>
              <li>Set its width to 1920 and height to 1080, or the size of your video. The graphics fit themselves to it.</li>
              <li>Keep the public live page on until the stream ends. Break, Top buys and All squads show here too.</li>
            </ol>
          </>
        )}
      </section>

      <section aria-label="Owners bidding from phones" className="space-y-2">
        <Toggle on={s.ownerBids} disabled={pending} onChange={(on) => toggle("owners", on)} label="Owners can bid from their phones">
          Each owner gets a private link with a bid button for their team. You still sell the player, and can still tap bids for owners in the room. Anyone with a team&apos;s link can bid for it, so send it only to the owner.
        </Toggle>
        {s.ownerBids && (
          <ul className="space-y-2 pl-7">
            {s.teams.map((t) => {
              const path = bidPaths[t.id];
              return (
                path && (
                  <li key={t.id} className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="min-w-40 font-semibold">{t.name}</span>
                    <button type="button" onClick={() => copy(path)} className={plain}>Copy link</button>
                    <button type="button" onClick={() => whatsapp(t.ownerPhone, `Your private link to bid for ${t.name} in the ${s.tournamentName} auction. Please don't share it:`, path)} className={plain}>
                      Send on WhatsApp
                    </button>
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => {
                        if (confirm(`Make a new link for ${t.name}? The old link stops working at once.`)) {
                          start(async () => setMsg((await safely(() => renewBidLink(s.tournamentId, t.id)))?.error ?? "New link made. Send it to the owner."));
                        }
                      }}
                      className={plain}
                    >
                      New link
                    </button>
                  </li>
                )
              );
            })}
          </ul>
        )}
      </section>
      {msg && <p role="status" className="text-sm font-medium">{msg}</p>}

      <form action={saveLogo} className="space-y-2">
        <p className="text-sm font-bold">Sponsor logo (optional)</p>
        <p className="text-xs text-foreground/60">Shown on the big screen before the auction starts and during breaks.</p>
        <div className="flex flex-wrap items-center gap-3">
          {s.sponsorUrl && (
            // eslint-disable-next-line @next/next/no-img-element -- uploaded sponsor logo
            <img src={s.sponsorUrl} alt="Sponsor logo" className="h-14 max-w-40 rounded-lg bg-white object-contain p-1 ring-1 ring-foreground/10" />
          )}
          <input name="sponsor" type="file" accept={IMAGE_TYPES.join(",")} aria-label="Sponsor logo" className="max-w-64 text-xs" />
          {s.sponsorUrl && (
            <label className="flex items-center gap-1.5 text-xs">
              <input name="remove" type="checkbox" className="accent-accent" /> Remove logo
            </label>
          )}
          <button type="submit" disabled={saving} className={plain}>{saving ? "Saving…" : "Save logo"}</button>
          {sponsor?.error && <span role="alert" className="text-sm font-medium text-danger">{sponsor.error}</span>}
          {sponsor?.saved && <span role="status" className="text-sm font-semibold text-green-700 dark:text-green-400">Saved.</span>}
        </div>
      </form>
    </div>
  );
}

function Toggle({ on, disabled, onChange, label, children }: { on: boolean; disabled: boolean; onChange: (on: boolean) => void; label: string; children: React.ReactNode }) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <input type="checkbox" checked={on} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-4 w-4 accent-accent" />
      <span>
        <span className="block text-sm font-bold">{label}</span>
        <span className="block max-w-3xl text-xs text-foreground/60">{children}</span>
      </span>
    </label>
  );
}
