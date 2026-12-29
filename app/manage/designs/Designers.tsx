"use client";

import { useActionState, useState, useTransition } from "react";
import type { DesignerLogin } from "@/lib/recent-designs";
import { addDesigner, resetDesignerPassword, setDesignerActive } from "./actions";

const inputCls = "rounded-lg border border-foreground/15 bg-background px-3 py-2 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/30";
const plain = "rounded-md border border-foreground/15 px-3 py-1.5 text-xs font-semibold hover:bg-foreground/5 disabled:opacity-60";

// Logins for designers: they can only add photos, which wait here for approval.
export default function Designers({ designers }: { designers: DesignerLogin[] }) {
  const [state, action, saving] = useActionState(addDesigner, undefined);
  return (
    <details className="mt-4 rounded-2xl border border-foreground/10 shadow-sm">
      <summary className="cursor-pointer select-none px-5 py-3 text-sm font-bold">Designer logins ({designers.length})</summary>
      <div className="space-y-4 border-t border-foreground/10 p-5">
        <p className="text-sm text-foreground/60">
          A designer can only add their own designs and see whether they were approved. They can&apos;t see bills, customers, tournaments or anyone else&apos;s designs.
        </p>
        <form action={action} className="flex flex-wrap items-center gap-2">
          <input name="username" required autoComplete="off" autoCapitalize="none" pattern="[A-Za-z0-9._\-]{2,32}" title="2 to 32 characters: letters, numbers, dot, dash or underscore" defaultValue={state?.username} placeholder="Username" aria-label="Designer username" className={inputCls} />
          <input name="password" type="password" required minLength={8} autoComplete="new-password" placeholder="Password (8+ characters)" aria-label="Designer password" className={inputCls} />
          <button type="submit" disabled={saving} className="rounded-lg bg-accent px-4 py-2 text-sm font-bold text-accent-foreground hover:bg-accent-hover disabled:opacity-60">
            {saving ? "Creating…" : "Create designer login"}
          </button>
        </form>
        {state?.error && <p role="alert" className="text-sm font-medium text-danger">{state.error}</p>}
        {state?.success && <p role="status" className="text-sm font-medium text-green-700 dark:text-green-400">{state.success}</p>}
        {designers.length > 0 && (
          <ul className="divide-y divide-foreground/10 rounded-xl border border-foreground/10">
            {designers.map((u) => (
              <Row key={u.username} u={u} />
            ))}
          </ul>
        )}
      </div>
    </details>
  );
}

function Row({ u }: { u: DesignerLogin }) {
  const [pending, start] = useTransition();
  const [changing, setChanging] = useState(false);
  const [state, action, saving] = useActionState(resetDesignerPassword.bind(null, u.username), undefined);
  return (
    <li className="space-y-2 px-4 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{u.username}</p>
          <p className="text-xs text-foreground/60">
            {u.active ? "Active" : "Disabled: can't sign in"} · {u.designs} {u.designs === 1 ? "design" : "designs"} · added {u.added}
          </p>
        </div>
        <button type="button" onClick={() => setChanging(!changing)} aria-expanded={changing} className={plain}>Set password</button>
        <button type="button" disabled={pending} onClick={() => start(async () => void (await setDesignerActive(u.username, !u.active)))} className={plain}>
          {u.active ? "Disable" : "Enable"}
        </button>
      </div>
      {changing && (
        <form action={action} className="flex flex-wrap items-center gap-2">
          <input name="password" type="password" required minLength={8} autoComplete="new-password" placeholder="New password (8+ characters)" aria-label={`New password for ${u.username}`} className={inputCls} />
          <button type="submit" disabled={saving} className={plain}>{saving ? "Saving…" : "Save password"}</button>
          {state?.error && <span role="alert" className="text-xs font-medium text-danger">{state.error}</span>}
          {state?.success && <span role="status" className="text-xs font-medium text-green-700 dark:text-green-400">{state.success}</span>}
        </form>
      )}
    </li>
  );
}
