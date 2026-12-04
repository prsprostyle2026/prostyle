"use client";

import { useActionState, useState, useTransition } from "react";
import type { AuctionSettings, AuctionTeam } from "@/lib/auction";
import { AUCTION_LIMITS, points } from "@/lib/tournament-options";
import { deleteAuctionTeam, saveAuctionSettings, saveAuctionTeam } from "../actions";

const inputCls =
  "w-full rounded-md border border-foreground/15 bg-background px-3 py-2 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/30";
const btnCls = "rounded-md bg-accent px-4 py-2 text-sm font-bold text-accent-foreground hover:bg-accent-hover disabled:opacity-60";

// Purse, base price, bid step, squad sizes, and the teams taking part.
export default function AuctionSetup({ tournamentId, settings, teams, started }: {
  tournamentId: string;
  settings: AuctionSettings;
  teams: AuctionTeam[];
  started: boolean;
}) {
  const [state, action, saving] = useActionState(saveAuctionSettings.bind(null, tournamentId), undefined);
  return (
    <div className="space-y-6">
      <form key={JSON.stringify(settings)} action={action} className="space-y-3">
        <p className="text-sm font-bold">Rules</p>
        <div className="grid gap-3 sm:grid-cols-5">
          <Field label="Purse per team (points)">
            <input name="purse" type="number" min={1} required defaultValue={settings.purse} className={inputCls} />
          </Field>
          <Field label="Base price (opening bid)">
            <input name="basePrice" type="number" min={1} required defaultValue={settings.basePrice} className={inputCls} />
          </Field>
          <Field label="Bid step">
            <input name="increment" type="number" min={1} required defaultValue={settings.increment} className={inputCls} />
          </Field>
          <Field label="Fewest players per team">
            <input name="minSquad" type="number" min={0} max={40} required defaultValue={settings.minSquad} className={inputCls} />
          </Field>
          <Field label="Most players per team">
            <input name="maxSquad" type="number" min={1} max={40} required defaultValue={settings.maxSquad} className={inputCls} />
          </Field>
        </div>
        <p className="text-xs text-foreground/60">
          A team can never bid so much that it couldn&apos;t buy the rest of its fewest players at the base price. Teams stop bidding once they
          have the most players.{started && " The auction has started: changes apply from the next bid."}
        </p>
        <div className="flex items-center gap-3">
          <button type="submit" disabled={saving} className={btnCls}>{saving ? "Saving…" : "Save rules"}</button>
          {state?.saved && <span role="status" className="text-sm font-semibold text-green-700 dark:text-green-400">Saved.</span>}
          {state?.error && <span role="alert" className="text-sm font-medium text-danger">{state.error}</span>}
        </div>
      </form>

      <div className="space-y-3 border-t border-foreground/10 pt-5">
        <p className="text-sm font-bold">Teams ({teams.length})</p>
        {teams.length > 0 && (
          <ul className="divide-y divide-foreground/10 rounded-lg border border-foreground/10">
            {teams.map((t) => (
              <TeamRow key={`${t.id}|${t.name}|${t.ownerName}|${t.ownerPhone}`} tournamentId={tournamentId} team={t} />
            ))}
          </ul>
        )}
        {teams.length < AUCTION_LIMITS.maxTeams && <TeamForm tournamentId={tournamentId} />}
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
      <li className="p-3">
        <TeamForm tournamentId={tournamentId} team={team} onDone={() => setEditing(false)} />
      </li>
    );
  }
  return (
    <li className="flex flex-wrap items-center gap-3 p-3 text-sm">
      <div className="min-w-0 flex-1">
        <p className="font-bold">{team.name}</p>
        <p className="text-xs text-foreground/60">
          {[team.ownerName && `Owner: ${team.ownerName}`, team.ownerPhone].filter(Boolean).join(" · ") || "No owner details"} · {team.squad} players ·{" "}
          {points(team.purseLeft)} left
        </p>
        {error && <p role="alert" className="text-xs font-medium text-danger">{error}</p>}
      </div>
      <button type="button" onClick={() => setEditing(true)} className="rounded-md border border-foreground/15 px-3 py-1.5 font-semibold hover:bg-foreground/5">
        Edit
      </button>
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (!confirm(`Remove ${team.name} from the auction?`)) return;
          start(async () => setError((await deleteAuctionTeam(tournamentId, team.id))?.error ?? ""));
        }}
        className="rounded-md px-3 py-1.5 font-semibold text-danger hover:bg-danger/10 disabled:opacity-60"
      >
        Remove
      </button>
    </li>
  );
}

function TeamForm({ tournamentId, team, onDone }: { tournamentId: string; team?: AuctionTeam; onDone?: () => void }) {
  const [formKey, setFormKey] = useState(0);
  const [state, action, saving] = useActionState(async (prev: Awaited<ReturnType<typeof saveAuctionTeam>>, fd: FormData) => {
    const r = await saveAuctionTeam(tournamentId, team?.id ?? null, prev, fd);
    if (r?.saved) {
      onDone?.();
      setFormKey((k) => k + 1);
    }
    return r;
  }, undefined);
  return (
    // A new form after each added team, so the fields clear.
    <form key={formKey} action={action} className="grid gap-2 sm:grid-cols-[1fr_1fr_10rem_auto_auto] sm:items-end">
      <Field label="Team name">
        <input name="name" required minLength={2} maxLength={AUCTION_LIMITS.teamName} defaultValue={team?.name} placeholder="e.g. Banashankari Blasters" className={inputCls} />
      </Field>
      <Field label="Owner">
        <input name="ownerName" maxLength={AUCTION_LIMITS.ownerName} defaultValue={team?.ownerName} className={inputCls} />
      </Field>
      <Field label="Owner mobile">
        <input name="ownerPhone" type="tel" inputMode="tel" maxLength={20} defaultValue={team?.ownerPhone} className={inputCls} />
      </Field>
      <button type="submit" disabled={saving} className={btnCls}>{saving ? "Saving…" : team ? "Save" : "+ Add team"}</button>
      {onDone ? (
        <button type="button" onClick={onDone} className="rounded-md border border-foreground/15 px-4 py-2 text-sm font-semibold hover:bg-foreground/5">
          Cancel
        </button>
      ) : (
        <span />
      )}
      {state?.error && <p role="alert" className="text-sm font-medium text-danger sm:col-span-5">{state.error}</p>}
    </form>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-medium text-foreground/70">{label}</span>
      {children}
    </label>
  );
}
