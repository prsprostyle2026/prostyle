"use client";

import { useActionState, useState, useTransition } from "react";
import type { TournamentLogin } from "@/lib/tournament-users";
import { addTournamentLogin, removeTournamentLogin, resetTournamentLoginPassword, type LoginFormState } from "../actions";

const inputCls =
  "w-full rounded-md border border-foreground/15 bg-background px-3 py-2 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/30";
const btn = "rounded-md border px-3 py-1.5 text-xs font-semibold disabled:opacity-60";

// Logins for the tournament's organisers. They can sign in and see this tournament's
// registrations and documents, and nothing else.
export default function TournamentLogins({ tournamentId, logins }: { tournamentId: string; logins: TournamentLogin[] }) {
  const [state, add, adding] = useActionState(
    (prev: LoginFormState, fd: FormData) => addTournamentLogin(tournamentId, prev, fd),
    undefined,
  );
  return (
    <section aria-labelledby="logins" className="mt-6 rounded-xl border border-foreground/10">
      <div className="border-b border-foreground/10 px-4 py-3">
        <h2 id="logins" className="text-sm font-bold">Tournament logins ({logins.length})</h2>
        <p className="mt-0.5 text-xs text-foreground/60">
          Logins for the organisers. They can see this tournament&apos;s registered players and uploaded documents (photo, Aadhaar, payment
          screenshot) and download the CSV. They can&apos;t change anything or see any other page.
        </p>
      </div>
      <div className="grid gap-0 lg:grid-cols-[1fr_300px]">
        <div>
          {logins.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-foreground/60">No logins yet.</p>
          ) : (
            <ul className="divide-y divide-foreground/10">
              {logins.map((l) => (
                <LoginRow key={l.username} tournamentId={tournamentId} login={l} />
              ))}
            </ul>
          )}
        </div>
        <form action={add} className="space-y-3 border-t border-foreground/10 p-4 lg:border-l lg:border-t-0">
          <p className="text-sm font-bold">Add a login</p>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-foreground/70">Username</span>
            <input
              name="username"
              required
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              pattern="[a-zA-Z0-9._\-]{2,32}"
              defaultValue={state?.error ? state.username : ""}
              key={state?.success ?? "form"}
              placeholder="e.g. ravi.organiser"
              className={inputCls}
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-foreground/70">Password</span>
            <input name="password" type="text" autoComplete="new-password" minLength={8} key={state?.success ?? "pw"} className={`${inputCls} font-mono`} />
            <span className="block text-xs text-foreground/60">At least 8 characters. Leave blank to add an existing tournament login.</span>
          </label>
          {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
          {state?.success && <p role="status" className="text-sm font-semibold text-green-700 dark:text-green-400">{state.success}</p>}
          <button
            type="submit"
            disabled={adding}
            className="w-full rounded-md bg-accent px-4 py-2 text-sm font-bold text-accent-foreground hover:bg-accent-hover disabled:opacity-60"
          >
            {adding ? "Adding…" : "Add login"}
          </button>
        </form>
      </div>
    </section>
  );
}

function LoginRow({ tournamentId, login }: { tournamentId: string; login: TournamentLogin }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [resetting, setResetting] = useState(false);
  const [state, reset, saving] = useActionState(
    (prev: LoginFormState, fd: FormData) => resetTournamentLoginPassword(tournamentId, login.username, prev, fd),
    undefined,
  );
  const others = login.tournaments - 1;
  return (
    <li className="px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold">{login.username}</p>
          <p className="text-xs text-foreground/60">
            Added by {login.grantedBy}, {login.grantedAt}
            {others > 0 && ` · also sees ${others} other tournament${others === 1 ? "" : "s"}`}
            {!login.active && " · disabled"}
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => setResetting((v) => !v)} className={`${btn} border-foreground/20 hover:bg-foreground/5`}>
            Set password
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              const what = others > 0 ? "They'll keep access to their other tournaments." : "Their login will be deleted.";
              if (!confirm(`Remove ${login.username} from this tournament? ${what}`)) return;
              start(async () => {
                const res = await removeTournamentLogin(tournamentId, login.username);
                if (res?.error) setError(res.error);
              });
            }}
            className={`${btn} border-danger text-danger hover:bg-danger/10`}
          >
            {pending ? "Removing…" : "Remove"}
          </button>
        </div>
      </div>
      {resetting && (
        <form action={reset} className="mt-2 flex flex-wrap items-start gap-2">
          <input
            name="password"
            type="text"
            required
            minLength={8}
            autoComplete="new-password"
            placeholder="New password (8+ characters)"
            aria-label={`New password for ${login.username}`}
            className={`${inputCls} max-w-64 font-mono`}
          />
          <button type="submit" disabled={saving} className={`${btn} border-accent bg-accent py-2 text-accent-foreground`}>
            {saving ? "Saving…" : "Save password"}
          </button>
        </form>
      )}
      {state?.error && <p role="alert" className="mt-1 text-xs text-danger">{state.error}</p>}
      {state?.success && <p role="status" className="mt-1 text-xs font-semibold text-green-700 dark:text-green-400">{state.success}</p>}
      {error && <p role="alert" className="mt-1 text-xs text-danger">{error}</p>}
    </li>
  );
}
