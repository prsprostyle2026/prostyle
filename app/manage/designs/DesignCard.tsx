"use client";

import Image from "next/image";
import { useState, useTransition } from "react";
import { DESIGN_TITLE_MAX, REVIEW_NOTE_MAX } from "@/lib/recent-design-options";
import type { RecentDesign } from "@/lib/recent-designs";
import { fileSizeLabel } from "@/lib/tournament-options";
import { deleteDesign, reviewDesign, updateDesign, updateMyDesign, type DesignResult } from "./actions";

const inputCls = "w-full rounded-lg border border-foreground/15 bg-background px-2.5 py-1.5 text-sm outline-none focus:border-accent";

// Staff approve, reject, change, hide or delete any design. A designer (`mine`) can change or delete their
// own until it's approved.
export default function DesignCard({ d, onHome = false, mine = false }: { d: RecentDesign; onHome?: boolean; mine?: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [title, setTitle] = useState(d.title);
  const [date, setDate] = useState(d.deliveredOn);
  const run = (fn: () => Promise<DesignResult>) => start(async () => setError((await fn())?.error ?? ""));
  const approved = d.status === "approved";
  const locked = mine && approved;
  const label = d.status === "pending" ? "Waiting for approval" : d.status === "rejected" ? "Not approved" : onHome ? "On the home page" : !d.shown ? "Hidden" : mine ? "Approved" : "Not on the home page";
  const changed = title.trim() !== d.title || date !== d.deliveredOn;

  return (
    <li className="overflow-hidden rounded-2xl border border-foreground/10 shadow-sm">
      <div className="relative aspect-[4/3] bg-neutral-100">
        <Image src={d.src} alt={d.title || "Recent design"} fill sizes="(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw" unoptimized={!approved} className={`object-contain ${d.shown ? "" : "opacity-40"}`} />
        <span className={`absolute left-2 top-2 rounded-full px-2.5 py-0.5 text-xs font-bold ${approved && (onHome || mine) ? "bg-green-600 text-white" : d.status === "pending" ? "bg-gold text-black" : "bg-neutral-900/80 text-white"}`}>
          {label}
        </span>
      </div>
      <div className="space-y-2 p-3">
        <input value={title} readOnly={locked} onChange={(e) => setTitle(e.target.value)} maxLength={DESIGN_TITLE_MAX} placeholder="Name (optional)" aria-label="Name" className={inputCls} />
        <input type="date" value={date} readOnly={locked} onChange={(e) => setDate(e.target.value)} aria-label="Delivered on" className={inputCls} />
        {d.status === "rejected" && (
          <p className="text-xs font-medium text-danger">
            {d.reviewNote ? `Reason: ${d.reviewNote}` : "No reason given."}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {!mine && !approved && (
            <button type="button" disabled={pending} onClick={() => run(() => reviewDesign(d.id, { approve: true, title, deliveredOn: date }))} className="rounded-md bg-green-600 px-3 py-1.5 font-bold text-white hover:bg-green-700 disabled:opacity-60">
              Approve
            </button>
          )}
          {!mine && d.status === "pending" && (
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                const note = prompt("Why isn't it approved? The designer sees this. You can leave it blank.");
                if (note !== null) run(() => reviewDesign(d.id, { approve: false, note: note.slice(0, REVIEW_NOTE_MAX) }));
              }}
              className="rounded-md border border-foreground/15 px-3 py-1.5 font-semibold hover:bg-foreground/5 disabled:opacity-60"
            >
              Reject
            </button>
          )}
          {mine && !approved && (changed || d.status === "rejected") && (
            <button type="button" disabled={pending} onClick={() => run(() => updateMyDesign(d.id, { title, deliveredOn: date }))} className="rounded-md bg-accent px-3 py-1.5 font-bold text-accent-foreground disabled:opacity-60">
              {d.status === "rejected" ? "Send again" : "Save"}
            </button>
          )}
          {!mine && approved && changed && (
            <button type="button" disabled={pending} onClick={() => run(() => updateDesign(d.id, { title, deliveredOn: date, shown: d.shown }))} className="rounded-md bg-accent px-3 py-1.5 font-bold text-accent-foreground disabled:opacity-60">
              Save
            </button>
          )}
          {!mine && approved && <button type="button" disabled={pending} onClick={() => run(() => updateDesign(d.id, { title: d.title, deliveredOn: d.deliveredOn, shown: !d.shown }))} className="rounded-md border border-foreground/15 px-3 py-1.5 font-semibold hover:bg-foreground/5 disabled:opacity-60">
            {d.shown ? "Hide" : "Show"}
          </button>}
          {!locked && <button
            type="button"
            disabled={pending}
            onClick={() => {
              if (confirm("Delete this design and its photo?")) run(() => deleteDesign(d.id));
            }}
            className="rounded-md px-3 py-1.5 font-semibold text-danger hover:bg-danger/10 disabled:opacity-60"
          >
            Delete
          </button>}
          <span className="ml-auto text-foreground/50">{fileSizeLabel(d.size)}{!mine && ` · ${d.createdBy}`}</span>
        </div>
        {error && <p role="alert" className="text-xs font-medium text-danger">{error}</p>}
      </div>
    </li>
  );
}
