"use client";

import { useState, useTransition } from "react";
import { deleteTournament } from "../actions";

// Shown only while nobody has registered. Asks before deleting.
export default function DeleteTournamentButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  return (
    <div className="mt-6 border-t border-foreground/10 pt-4">
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (!confirm("Delete this tournament? This can't be undone.")) return;
          start(async () => {
            const res = await deleteTournament(id);
            if (res?.error) setError(res.error);
          });
        }}
        className="rounded-md border border-danger px-4 py-2 text-sm font-bold text-danger hover:bg-danger/10 disabled:opacity-60"
      >
        {pending ? "Deleting…" : "Delete tournament"}
      </button>
      {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
    </div>
  );
}
