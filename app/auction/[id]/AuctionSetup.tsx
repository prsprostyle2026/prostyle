"use client";

import { useActionState, useState, useTransition } from "react";
import { shrinkFormImages } from "@/app/components/shrinkImage";
import type { AuctionSettings, AuctionTeam } from "@/lib/auction";
import { AUCTION_LIMITS, IMAGE_TYPES, points } from "@/lib/tournament-options";
import { deleteAuctionTeam, saveAuctionSettings, saveAuctionTeam } from "../actions";
import TeamLogo from "./TeamLogo";

const inputCls =
  "w-full rounded-lg border border-foreground/15 bg-background px-3 py-2 text-sm shadow-sm outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/30";
const btnCls = "rounded-lg bg-accent px-4 py-2 text-sm font-bold text-accent-foreground shadow-sm hover:bg-accent-hover disabled:opacity-60";

// Purse, base price, bid step, squad sizes, and the teams taking part.
export default function AuctionSetup({ tournamentId, settings, teams, started }: {
  tournamentId: string;
  settings: AuctionSettings;
  teams: AuctionTeam[];
  started: boolean;
}) {
  const [state, action, saving] = useActionState(saveAuctionSettings.bind(null, tournamentId), undefined);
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
        </div>
        <p className="text-xs leading-relaxed text-foreground/60">
          A team can never bid so much that it couldn&apos;t buy the rest of its fewest players at the base price, and stops bidding once its squad is
          full.{started && " The auction has started: changes apply from the next bid."}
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
              <TeamRow key={`${t.id}|${t.name}|${t.ownerName}|${t.ownerPhone}|${t.logoUrl}`} tournamentId={tournamentId} team={t} />
            ))}
          </ul>
        )}
        {teams.length < AUCTION_LIMITS.maxTeams && (
          <div className="rounded-xl border border-dashed border-foreground/20 p-4">
            <p className="mb-3 text-sm font-semibold">Add a team</p>
            <TeamForm tournamentId={tournamentId} />
          </div>
        )}
      </div>
    </div>
  );
}

function TeamRow({ tournamentId, team }: { tournamentId: string; team: AuctionTeam }) {
  const [editing, setEditing] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  if (editing) {
    return (
      <li className="rounded-xl border border-accent/50 bg-background p-4 sm:col-span-2">
        <TeamForm tournamentId={tournamentId} team={team} onDone={() => setEditing(false)} />
      </li>
    );
  }
  return (
    <li className="flex items-center gap-3 rounded-xl border border-foreground/10 bg-background p-3 shadow-sm">
      <TeamLogo name={team.name} url={team.logoUrl} size={48} />
      <div className="min-w-0 flex-1 text-sm">
        <p className="truncate font-bold">{team.name}</p>
        <p className="truncate text-xs text-foreground/60">
          {[team.ownerName, team.ownerPhone].filter(Boolean).join(" · ") || "No owner details"}
        </p>
        <p className="text-xs text-foreground/60">
          {team.squad} players · {points(team.purseLeft)} left
        </p>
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
            start(async () => setError((await deleteAuctionTeam(tournamentId, team.id))?.error ?? ""));
          }}
          className="rounded-md px-2.5 py-1 font-semibold text-danger hover:bg-danger/10 disabled:opacity-60"
        >
          Remove
        </button>
      </div>
    </li>
  );
}

function TeamForm({ tournamentId, team, onDone }: { tournamentId: string; team?: AuctionTeam; onDone?: () => void }) {
  const [formKey, setFormKey] = useState(0);
  const [preview, setPreview] = useState<string | null>(null);
  const [name, setName] = useState(team?.name ?? "");
  const [state, action, saving] = useActionState(async (prev: Awaited<ReturnType<typeof saveAuctionTeam>>, fd: FormData) => {
    const r = await saveAuctionTeam(tournamentId, team?.id ?? null, prev, await shrinkFormImages(fd, ["logo"], 600));
    if (r?.saved) {
      onDone?.();
      setFormKey((k) => k + 1);
      setPreview(null);
      setName("");
    }
    return r;
  }, undefined);
  const shown = preview ?? team?.logoUrl ?? null;
  return (
    // A new form after each added team, so the fields clear.
    <form key={formKey} action={action} className="space-y-3">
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
        <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-3">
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
        </div>
      </div>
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

function Field({ label, wide, children }: { label: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <label className={`block space-y-1 ${wide ? "col-span-2" : ""}`}>
      <span className="text-xs font-semibold text-foreground/70">{label}</span>
      {children}
    </label>
  );
}
