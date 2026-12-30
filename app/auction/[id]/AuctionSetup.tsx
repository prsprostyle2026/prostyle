"use client";

import { Fragment, startTransition, useActionState, useState, useTransition } from "react";
import { shrinkFormImages } from "@/app/components/shrinkImage";
import type { AuctionPlayer, AuctionSettings, AuctionTeam } from "@/lib/auction";
import { AUCTION_LIMITS, IMAGE_TYPES, LIMITS, NEW_PLAYER, PLAYER_ROLES, PLAYER_ROLE_PLURALS, points } from "@/lib/tournament-options";
import { MAX_STEPS, RETAINED_LABELS } from "@/lib/auction-rules";
import { deleteAuctionTeam, saveAuctionSettings, saveAuctionTeam } from "../actions";
import { safely } from "./safely";
import TeamLogo from "./TeamLogo";
import UnregisteredPlayers from "./UnregisteredPlayers";

const inputCls =
  "w-full rounded-lg border border-foreground/15 bg-background px-3 py-2 text-sm shadow-sm outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/30";
const btnCls = "rounded-lg bg-accent px-4 py-2 text-sm font-bold text-accent-foreground shadow-sm hover:bg-accent-hover disabled:opacity-60";

// Purse, base price, bid step, squad sizes, and the teams taking part.
export default function AuctionSetup({ tournamentId, settings, teams, players, currentId, started }: {
  tournamentId: string;
  settings: AuctionSettings;
  teams: AuctionTeam[];
  players: AuctionPlayer[];
  currentId: string | null;
  started: boolean;
}) {
  const [state, action, saving] = useActionState(
    async (prev: Awaited<ReturnType<typeof saveAuctionSettings>>, fd: FormData): ReturnType<typeof saveAuctionSettings> => safely(() => saveAuctionSettings(tournamentId, prev, fd)),
    undefined,
  );
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,20rem)_1fr]">
      <form key={JSON.stringify(settings)} action={action} className="space-y-3 rounded-xl border border-foreground/10 bg-background p-4">
        <p className="text-sm font-bold">Auction rules</p>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Purse per team (pts)" wide>
            <input name="purse" type="number" min={1} required defaultValue={settings.purse} className={inputCls} />
          </Field>
          <Field label="Base price">
            <input name="basePrice" type="number" min={1} required defaultValue={settings.basePrice} className={inputCls} />
          </Field>
          <Field label="Bid step">
            <input name="increment" type="number" min={1} required defaultValue={settings.increment} className={inputCls} />
          </Field>
          <Field label="Fewest players">
            <input name="minSquad" type="number" min={0} max={40} required defaultValue={settings.minSquad} className={inputCls} />
          </Field>
          <Field label="Most players">
            <input name="maxSquad" type="number" min={1} max={40} required defaultValue={settings.maxSquad} className={inputCls} />
          </Field>
          <Field label="Bid clock in seconds (0 = no clock)" wide>
            <input name="timer" type="number" min={0} max={300} required defaultValue={settings.timer} className={inputCls} />
          </Field>
        </div>
        <div className="space-y-2 rounded-lg bg-foreground/[0.03] p-3">
          <Check name="reserve" on={settings.reserve} label="Keep points back for the rest of the squad">
            A team can&apos;t bid so much that it couldn&apos;t buy the rest of its fewest players at the base price.
          </Check>
          <Check name="confirm" on={settings.confirm} label="Ask before Sold and Unsold">Turn it off for a faster auction. A sale can still be undone.</Check>
          <Check name="stopLate" on={settings.stopLate} label="Phones can't bid after the clock reaches 0">You can still tap bids for owners in the room.</Check>
          <Field label="Base price for unsold players who come back (optional)">
            <input name="unsoldBase" type="number" min={1} defaultValue={settings.unsoldBase ?? ""} placeholder="Same as before" className={inputCls} />
          </Field>
        </div>
        <details open={settings.steps.length > 0}>
          <summary className="cursor-pointer text-xs font-bold">Bigger bid steps at higher prices (optional)</summary>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <span className="text-[11px] font-semibold text-foreground/60">From this price</span>
            <span className="text-[11px] font-semibold text-foreground/60">Bids go up by</span>
            {Array.from({ length: MAX_STEPS }, (_, i) => (
              <Fragment key={i}>
                <input name={`from${i}`} type="number" min={1} defaultValue={settings.steps[i]?.from} placeholder={["1000", "2000"][i]} aria-label={`Bid step ${i + 1}: from price`} className={inputCls} />
                <input name={`step${i}`} type="number" min={1} defaultValue={settings.steps[i]?.step} placeholder={["100", "200"][i]} aria-label={`Bid step ${i + 1}: step`} className={inputCls} />
              </Fragment>
            ))}
          </div>
        </details>
        <details open={Object.keys(settings.roleMin).length > 0}>
          <summary className="cursor-pointer text-xs font-bold">Fewest of each player type (optional)</summary>
          <p className="mt-1 text-[11px] text-foreground/60">A reminder in red for teams that are short. It doesn&apos;t stop anyone bidding.</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {PLAYER_ROLES.map((r, i) => (
              <Field key={r} label={PLAYER_ROLE_PLURALS[r]}>
                <input name={`role${i}`} type="number" min={0} max={40} defaultValue={settings.roleMin[r] ?? ""} placeholder="0" className={inputCls} />
              </Field>
            ))}
          </div>
        </details>
        <p className="text-xs leading-relaxed text-foreground/60">
          A team stops bidding once its squad is full.{started && " The auction has started: changes apply from the next bid."}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={saving} className={btnCls}>{saving ? "Saving…" : "Save rules"}</button>
          {state?.saved && <span role="status" className="text-sm font-semibold text-green-700 dark:text-green-400">Saved.</span>}
          {state?.error && <span role="alert" className="text-sm font-medium text-danger">{state.error}</span>}
        </div>
      </form>

      <div className="space-y-3">
        <p className="text-sm font-bold">Teams ({teams.length})</p>
        {teams.length > 0 && (
          <ul className="grid gap-3 sm:grid-cols-2">
            {teams.map((t) => (
              <TeamRow key={`${t.id}|${t.name}|${t.ownerName}|${t.ownerPhone}|${t.logoUrl}|${t.ownPurse}`} tournamentId={tournamentId} purse={settings.purse} team={t} players={players} currentId={currentId} />
            ))}
          </ul>
        )}
        {teams.length < AUCTION_LIMITS.maxTeams && (
          <div className="rounded-xl border border-dashed border-foreground/20 p-4">
            <p className="mb-3 text-sm font-semibold">Add a team</p>
            <TeamForm tournamentId={tournamentId} purse={settings.purse} players={players} currentId={currentId} />
          </div>
        )}
        <UnregisteredPlayers tournamentId={tournamentId} teams={teams} players={players} />
      </div>
    </div>
  );
}

type Pool = { players: AuctionPlayer[]; currentId: string | null; purse: number };

function TeamRow({ tournamentId, team, players, currentId, purse }: { tournamentId: string; team: AuctionTeam } & Pool) {
  const [editing, setEditing] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  if (editing) {
    return (
      <li className="rounded-xl border border-accent/50 bg-background p-4 sm:col-span-2">
        <TeamForm tournamentId={tournamentId} purse={purse} team={team} players={players} currentId={currentId} onDone={() => setEditing(false)} />
      </li>
    );
  }
  const kept = players.filter((p) => p.teamId === team.id && p.retainedAs);
  return (
    <li className="flex items-center gap-3 rounded-xl border border-foreground/10 bg-background p-3 shadow-sm">
      <TeamLogo name={team.name} url={team.logoUrl} size={48} />
      <div className="min-w-0 flex-1 text-sm">
        <p className="truncate font-bold">{team.name}</p>
        <p className="truncate text-xs text-foreground/60">
          {[team.ownerName, team.ownerPhone].filter(Boolean).join(" · ") || "No owner details"}
        </p>
        <p className="text-xs text-foreground/60">
          {team.squad} players · {points(team.purseLeft)} left{team.ownPurse !== null && ` of its own ${points(team.ownPurse)}`}
        </p>
        {kept.map((p) => (
          <p key={p.id} className="truncate text-xs">
            <span className="font-bold text-accent-ink">{RETAINED_LABELS[p.retainedAs!]}:</span> {p.name}
          </p>
        ))}
        {error && <p role="alert" className="text-xs font-medium text-danger">{error}</p>}
      </div>
      <div className="flex shrink-0 flex-col gap-1 text-xs">
        <button type="button" onClick={() => setEditing(true)} className="rounded-md border border-foreground/15 px-2.5 py-1 font-semibold hover:bg-foreground/5">
          Edit
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            if (!confirm(`Remove ${team.name} from the auction?`)) return;
            start(async () => setError((await safely(() => deleteAuctionTeam(tournamentId, team.id)))?.error ?? ""));
          }}
          className="rounded-md px-2.5 py-1 font-semibold text-danger hover:bg-danger/10 disabled:opacity-60"
        >
          Remove
        </button>
      </div>
    </li>
  );
}

function TeamForm({ tournamentId, team, players, currentId, purse, onDone }: { tournamentId: string; team?: AuctionTeam; onDone?: () => void } & Pool) {
  const [formKey, setFormKey] = useState(0);
  const [preview, setPreview] = useState<string | null>(null);
  const [name, setName] = useState(team?.name ?? "");
  const [newIcon, setNewIcon] = useState(false); // the icon player hasn't registered
  const [state, action, saving] = useActionState(async (prev: Awaited<ReturnType<typeof saveAuctionTeam>>, fd: FormData): ReturnType<typeof saveAuctionTeam> => {
    const r = await safely(async () => saveAuctionTeam(tournamentId, team?.id ?? null, prev, await shrinkFormImages(await shrinkFormImages(fd, ["logo"], 600), ["iconPhoto"])), 60);
    if (r && "saved" in r && r.saved) {
      onDone?.();
      setFormKey((k) => k + 1);
      setPreview(null);
      setName("");
      setNewIcon(false);
    }
    return r;
  }, undefined);
  const free = players.filter((p) => p.status !== "sold" && p.id !== currentId);
  const shown = preview ?? team?.logoUrl ?? null;
  return (
    // A new form after each added team, so the fields clear.
    // Sent from onSubmit, because a form's own action clears the fields even when there's a mistake to fix.
    <form
      key={formKey}
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="space-y-3"
    >
      <div className="flex items-start gap-4">
        <label className="group relative shrink-0 cursor-pointer" title="Choose a logo">
          <TeamLogo name={name || "?"} url={shown} size={72} />
          <span className="absolute -bottom-1 -right-1 rounded-full bg-foreground px-2 py-0.5 text-[10px] font-bold text-background shadow group-hover:bg-accent group-hover:text-accent-foreground">
            {shown ? "Change" : "Logo"}
          </span>
          <input
            name="logo"
            type="file"
            accept={IMAGE_TYPES.join(",")}
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              setPreview((old) => {
                if (old) URL.revokeObjectURL(old);
                return f ? URL.createObjectURL(f) : null;
              });
            }}
          />
        </label>
        <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-2">
          <Field label="Team name">
            <input
              name="name"
              required
              minLength={2}
              maxLength={AUCTION_LIMITS.teamName}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Banashankari Blasters"
              className={inputCls}
            />
          </Field>
          <Field label="Owner">
            <input name="ownerName" maxLength={AUCTION_LIMITS.ownerName} defaultValue={team?.ownerName} className={inputCls} />
          </Field>
          <Field label="Owner mobile">
            <input name="ownerPhone" type="tel" inputMode="tel" maxLength={20} defaultValue={team?.ownerPhone} placeholder="10-digit mobile" className={inputCls} />
          </Field>
          <Field label="Own purse (optional)">
            <input name="purse" type="number" min={1} defaultValue={team?.ownPurse ?? ""} placeholder={`Same as the rest: ${purse}`} className={inputCls} />
          </Field>
        </div>
      </div>
      <fieldset className="space-y-2">
        <legend className="text-xs font-semibold text-foreground/70">Captain and icon player (optional)</legend>
        <p className="text-[11px] text-foreground/60">
          They join the team without bidding. The price comes out of the purse; use 0 if they cost nothing. The list has confirmed players who aren&apos;t in a team yet. An icon player
          who hasn&apos;t registered can be added with just a name, photo and player type.
          {team && " To change one already added, use Edit under Squads."}
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          {(["captain", "icon"] as const).map((as) => (
            <div key={as} className="flex gap-2">
              <select
                name={`${as}Id`}
                defaultValue=""
                onChange={as === "icon" ? (e) => setNewIcon(e.target.value === NEW_PLAYER) : undefined}
                aria-label={RETAINED_LABELS[as]}
                className={`${inputCls} min-w-0 flex-1`}
              >
                <option value="">{team ? `Add ${as === "icon" ? "an icon player" : "a captain"}` : `No ${RETAINED_LABELS[as].toLowerCase()}`}</option>
                {as === "icon" && <option value={NEW_PLAYER}>+ Add unregistered player</option>}
                {free.map((p) => (
                  <option key={p.id} value={p.id}>{p.regNo !== null ? `#${p.regNo} ` : ""}{p.name} ({p.role})</option>
                ))}
              </select>
              <input name={`${as}Price`} type="number" min={0} placeholder="Price: 0" aria-label={`${RETAINED_LABELS[as]} price in points`} title="Price in points" className={`${inputCls} !w-24 shrink-0`} />
            </div>
          ))}
        </div>
        {newIcon && <NewIconFields />}
      </fieldset>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={saving} className={btnCls}>{saving ? "Saving…" : team ? "Save team" : "+ Add team"}</button>
        {onDone && (
          <button type="button" onClick={onDone} className="rounded-lg border border-foreground/15 px-4 py-2 text-sm font-semibold hover:bg-foreground/5">
            Cancel
          </button>
        )}
        {team?.logoUrl && !preview && (
          <label className="flex items-center gap-1.5 text-xs text-foreground/70">
            <input name="removeLogo" type="checkbox" className="h-3.5 w-3.5 accent-accent" /> Remove logo
          </label>
        )}
        <span className="text-xs text-foreground/50">Logo: square JPG, PNG or WebP works best.</span>
      </div>
      {state?.error && <p role="alert" className="text-sm font-medium text-danger">{state.error}</p>}
    </form>
  );
}

// An icon player who hasn't registered. Their price is the one next to the list above.
function NewIconFields() {
  const [photo, setPhoto] = useState<string | null>(null);
  return (
    <div className="flex flex-wrap items-end gap-3 rounded-lg bg-foreground/[0.03] p-3">
      {/* eslint-disable-next-line @next/next/no-img-element -- preview of a file on this device */}
      {photo && <img src={photo} alt="Chosen photo" className="h-16 w-16 rounded-lg object-cover" />}
      <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-3">
        <Field label="Icon player's name">
          <input name="iconName" required minLength={2} maxLength={LIMITS.playerName} className={inputCls} />
        </Field>
        <Field label="Player type">
          <select name="iconRole" required defaultValue="" className={inputCls}>
            <option value="">Choose</option>
            {PLAYER_ROLES.map((r) => <option key={r}>{r}</option>)}
          </select>
        </Field>
        <Field label="Photo">
          <input
            name="iconPhoto"
            type="file"
            required
            accept={IMAGE_TYPES.join(",")}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (photo) URL.revokeObjectURL(photo);
              setPhoto(f ? URL.createObjectURL(f) : null);
            }}
            className={inputCls}
          />
        </Field>
      </div>
    </div>
  );
}

function Check({ name, on, label, children }: { name: string; on: boolean; label: string; children: React.ReactNode }) {
  return (
    <label className="flex cursor-pointer items-start gap-2">
      <input name={name} type="checkbox" defaultChecked={on} className="mt-0.5 h-4 w-4 shrink-0 accent-accent" />
      <span>
        <span className="block text-xs font-bold">{label}</span>
        <span className="block text-[11px] text-foreground/60">{children}</span>
      </span>
    </label>
  );
}

function Field({ label, wide, children }: { label: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <label className={`block space-y-1 ${wide ? "col-span-2" : ""}`}>
      <span className="text-xs font-semibold text-foreground/70">{label}</span>
      {children}
    </label>
  );
}
