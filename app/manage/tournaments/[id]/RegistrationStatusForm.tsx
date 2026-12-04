"use client";

import { useActionState } from "react";
import { LIMITS, REG_STATUSES, REG_STATUS_LABELS, type RegStatus } from "@/lib/tournament-options";
import { setRegistrationStatus, setTeamStatus } from "../actions";

const inputCls =
  "w-full rounded-md border border-foreground/15 bg-background px-3 py-2 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/30";

// Confirm a registration after checking the payment and Aadhaar, or reject it with a reason.
// With `team`, `id` is a corporate team and the status applies to all its players.
export default function RegistrationStatusForm({ id, status, note, team = false }: { id: string; status: RegStatus; note: string; team?: boolean }) {
  const [state, action, saving] = useActionState((team ? setTeamStatus : setRegistrationStatus).bind(null, id), undefined);
  return (
    // Re-mounted when the saved values change, so the fields always show what's stored.
    <form key={`${status}|${note}`} action={action} className="mt-3 grid gap-2 border-t border-foreground/10 pt-3 sm:grid-cols-[12rem_1fr_auto] sm:items-end">
      <label className="block space-y-1">
        <span className="text-xs font-medium text-foreground/70">{team ? "Team status (all players)" : "Status"}</span>
        <select name="status" defaultValue={status} className={inputCls}>
          {REG_STATUSES.map((s) => (
            <option key={s} value={s}>{REG_STATUS_LABELS[s]}</option>
          ))}
        </select>
      </label>
      <label className="block space-y-1">
        <span className="text-xs font-medium text-foreground/70">Note (required to reject)</span>
        <input name="note" maxLength={LIMITS.note} defaultValue={note} placeholder="e.g. Payment received in bank" className={inputCls} />
      </label>
      <button type="submit" disabled={saving} className="rounded-md bg-accent px-4 py-2 text-sm font-bold text-accent-foreground hover:bg-accent-hover disabled:opacity-60">
        {saving ? "Saving…" : "Save"}
      </button>
      {state?.error && <p role="alert" className="text-xs font-medium text-danger sm:col-span-3">{state.error}</p>}
    </form>
  );
}
