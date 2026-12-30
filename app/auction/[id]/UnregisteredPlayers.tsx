"use client";

import { startTransition, useActionState, useState, useTransition } from "react";
import { shrinkFormImages } from "@/app/components/shrinkImage";
import type { AuctionPlayer, AuctionTeam } from "@/lib/auction";
import { RETAINED_LABELS } from "@/lib/auction-rules";
import { IMAGE_TYPES, LIMITS, PLAYER_ROLES, points } from "@/lib/tournament-options";
import { deleteUnregistered, updateUnregistered, type AuctionFormState } from "../actions";
import { safely } from "./safely";

const input = "w-full rounded-lg border border-foreground/15 bg-background px-3 py-2 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/30";
const plain = "rounded-md border border-foreground/15 px-2.5 py-1 text-xs font-semibold hover:bg-foreground/5 disabled:opacity-60";

// Players added by name and photo, whether in a team or back in the pool: correct or delete them.
export default function UnregisteredPlayers({ tournamentId, teams, players }: { tournamentId: string; teams: AuctionTeam[]; players: AuctionPlayer[] }) {
  const list = players.filter((p) => p.unregistered);
  if (!list.length) return null;
  return (
    <section aria-label="Unregistered players" className="space-y-2 pt-2">
      <p className="text-sm font-bold">Unregistered players ({list.length})</p>
      <ul className="grid gap-3 sm:grid-cols-2">
        {list.map((p) => (
          <Row key={p.id} tournamentId={tournamentId} p={p} team={teams.find((t) => t.id === p.teamId)} />
        ))}
      </ul>
    </section>
  );
}

function Row({ tournamentId, p, team }: { tournamentId: string; p: AuctionPlayer; team?: AuctionTeam }) {
  const [editing, setEditing] = useState(false);
  const [deleting, start] = useTransition();
  const [error, setError] = useState("");
  if (editing) return <EditForm tournamentId={tournamentId} p={p} onDone={() => setEditing(false)} />;
  return (
    <li className="flex items-center gap-3 rounded-xl border border-foreground/10 bg-background p-3 shadow-sm">
      <Photo url={p.photoUrl} />
      <div className="min-w-0 flex-1 text-sm">
        <p className="truncate font-bold">{p.name}</p>
        <p className="truncate text-xs text-foreground/60">{p.role}</p>
        <p className="truncate text-xs text-foreground/60">
          {team ? `${team.name}${p.retainedAs ? ` · ${RETAINED_LABELS[p.retainedAs]}` : ""} · ${points(p.price ?? 0)}` : "Not in a team"}
        </p>
        {error && <p role="alert" className="text-xs font-medium text-danger">{error}</p>}
      </div>
      <div className="flex shrink-0 flex-col gap-1">
        <button type="button" disabled={deleting} onClick={() => setEditing(true)} aria-label={`Edit ${p.name}`} className={plain}>Edit</button>
        <button
          type="button"
          disabled={deleting}
          aria-label={`Delete ${p.name}`}
          onClick={() => {
            const back = team ? ` ${team.name} gets ${points(p.price ?? 0)} back.` : "";
            if (!confirm(`Delete ${p.name} and their photo?${back} This can't be undone.`)) return;
            start(async () => setError((await safely(() => deleteUnregistered(tournamentId, p.id)))?.error ?? ""));
          }}
          className="rounded-md px-2.5 py-1 text-xs font-semibold text-danger hover:bg-danger/10 disabled:opacity-60"
        >
          {deleting ? "Deleting…" : "Delete"}
        </button>
      </div>
    </li>
  );
}

function EditForm({ tournamentId, p, onDone }: { tournamentId: string; p: AuctionPlayer; onDone: () => void }) {
  const [preview, setPreview] = useState<string | null>(null);
  const [state, action, saving] = useActionState(async (prev: AuctionFormState, fd: FormData): Promise<AuctionFormState> => {
    const r = await safely(async () => updateUnregistered(tournamentId, p.id, prev, await shrinkFormImages(fd, ["photo"])), 60);
    if (r && "saved" in r && r.saved) onDone();
    return r;
  }, undefined);
  return (
    <li className="rounded-xl border border-accent/50 bg-background p-4 sm:col-span-2">
      {/* Sent from onSubmit, so what was typed stays if there's a mistake to fix. */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          startTransition(() => action(fd));
        }}
        className="space-y-3"
      >
        <div className="flex flex-wrap items-end gap-3">
          <Photo url={preview ?? p.photoUrl} />
          <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-foreground/70">Name</span>
              <input name="playerName" required minLength={2} maxLength={LIMITS.playerName} defaultValue={p.name} className={input} />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-foreground/70">Player type</span>
              <select name="playerRole" required defaultValue={p.role} className={input}>
                {PLAYER_ROLES.map((r) => <option key={r}>{r}</option>)}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-foreground/70">New photo (optional)</span>
              <input
                name="photo"
                type="file"
                accept={IMAGE_TYPES.join(",")}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (preview) URL.revokeObjectURL(preview);
                  setPreview(f ? URL.createObjectURL(f) : null);
                }}
                className={input}
              />
            </label>
          </div>
        </div>
        {state?.error && <p role="alert" className="text-sm font-medium text-danger">{state.error}</p>}
        <div className="flex gap-2">
          <button type="submit" disabled={saving} className="rounded-lg bg-accent px-4 py-2 text-sm font-bold text-accent-foreground hover:bg-accent-hover disabled:opacity-60">
            {saving ? "Saving…" : "Save player"}
          </button>
          <button type="button" disabled={saving} onClick={onDone} className="rounded-lg border border-foreground/15 px-4 py-2 text-sm font-semibold hover:bg-foreground/5 disabled:opacity-60">Cancel</button>
        </div>
      </form>
    </li>
  );
}

function Photo({ url }: { url: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- private uploaded photo, or a preview from this device
  return <img src={url} alt="" className="h-14 w-14 shrink-0 rounded-lg object-cover ring-1 ring-foreground/10" />;
}
