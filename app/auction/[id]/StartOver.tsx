"use client";

import { useState, useTransition } from "react";
import { RESET_WORD } from "@/lib/auction-rules";
import { resetAuction } from "../actions";
import { safely } from "./safely";

// Clears the results after a practice run. The word has to be typed, so it can't happen by accident.
export default function StartOver({ tournamentId, results }: { tournamentId: string; results: number }) {
  const [typed, setTyped] = useState("");
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await safely(() => resetAuction(tournamentId, typed));
          setMsg(r?.error ?? "Done. Every player is back in the auction.");
          if (!r) setTyped("");
        });
      }}
      className="space-y-3 text-sm"
    >
      <p className="max-w-3xl text-foreground/70">
        Clears every sale, unsold call and bid ({results} {results === 1 ? "player has" : "players have"} a result now) and gives teams their points back. Teams, rules,
        categories, captains, icon players and retained players all stay. <strong className="text-danger">This can&apos;t be undone, so download the squads first if you want to keep them.</strong>
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <input
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder={`Type ${RESET_WORD}`}
          aria-label={`Type ${RESET_WORD} to start over`}
          autoComplete="off"
          className="w-40 rounded-lg border border-foreground/15 bg-background px-3 py-2 outline-none focus:border-danger"
        />
        <button type="submit" disabled={pending || typed.trim().toUpperCase() !== RESET_WORD} className="rounded-lg bg-danger px-4 py-2 font-bold text-white disabled:opacity-40">
          {pending ? "Clearing…" : "Start the auction over"}
        </button>
        {msg && <span role="status" className="font-medium">{msg}</span>}
      </div>
    </form>
  );
}
