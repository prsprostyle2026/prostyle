"use client";

import Image from "next/image";
import { useState, useTransition } from "react";
import { DESIGN_TITLE_MAX } from "@/lib/recent-design-options";
import type { RecentDesign } from "@/lib/recent-designs";
import { fileSizeLabel } from "@/lib/tournament-options";
import { deleteDesign, updateDesign, type DesignResult } from "./actions";

const inputCls = "w-full rounded-lg border border-foreground/15 bg-background px-2.5 py-1.5 text-sm outline-none focus:border-accent";

export default function DesignCard({ d, onHome }: { d: RecentDesign; onHome: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [title, setTitle] = useState(d.title);
  const [date, setDate] = useState(d.deliveredOn);
  const run = (fn: () => Promise<DesignResult>) => start(async () => setError((await fn())?.error ?? ""));
  const changed = title.trim() !== d.title || date !== d.deliveredOn;

  return (
    <li className="overflow-hidden rounded-2xl border border-foreground/10 shadow-sm">
      <div className="relative aspect-[4/3] bg-neutral-100">
        <Image src={d.src} alt={d.title || "Recent design"} fill sizes="(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw" className={`object-contain ${d.shown ? "" : "opacity-40"}`} />
        <span className={`absolute left-2 top-2 rounded-full px-2.5 py-0.5 text-xs font-bold ${onHome ? "bg-green-600 text-white" : "bg-neutral-900/80 text-white"}`}>
          {onHome ? "On the home page" : d.shown ? "Not on the home page" : "Hidden"}
        </span>
      </div>
      <div className="space-y-2 p-3">
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={DESIGN_TITLE_MAX} placeholder="Name (optional)" aria-label="Name" className={inputCls} />
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Delivered on" className={inputCls} />
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {changed && (
            <button type="button" disabled={pending} onClick={() => run(() => updateDesign(d.id, { title, deliveredOn: date, shown: d.shown }))} className="rounded-md bg-accent px-3 py-1.5 font-bold text-accent-foreground disabled:opacity-60">
              Save
            </button>
          )}
          <button type="button" disabled={pending} onClick={() => run(() => updateDesign(d.id, { title: d.title, deliveredOn: d.deliveredOn, shown: !d.shown }))} className="rounded-md border border-foreground/15 px-3 py-1.5 font-semibold hover:bg-foreground/5 disabled:opacity-60">
            {d.shown ? "Hide" : "Show"}
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              if (confirm("Delete this design and its photo?")) run(() => deleteDesign(d.id));
            }}
            className="rounded-md px-3 py-1.5 font-semibold text-danger hover:bg-danger/10 disabled:opacity-60"
          >
            Delete
          </button>
          <span className="ml-auto text-foreground/50">{fileSizeLabel(d.size)} · {d.createdBy}</span>
        </div>
        {error && <p role="alert" className="text-xs font-medium text-danger">{error}</p>}
      </div>
    </li>
  );
}
