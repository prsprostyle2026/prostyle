"use client";

import { useRef, useState } from "react";
import { shrinkImage } from "@/app/components/shrinkImage";
import { DESIGN_TITLE_MAX } from "@/lib/recent-design-options";
import { IMAGE_TYPES } from "@/lib/tournament-options";
import { addDesign } from "./actions";

const inputCls = "w-full rounded-lg border border-foreground/15 bg-background px-3 py-2 text-sm shadow-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/30";

// Adds one or many photos. They are sent one at a time, so a problem with one doesn't lose the others.
export default function UploadForm({ today, needsApproval = false }: { today: string; needsApproval?: boolean }) {
  const form = useRef<HTMLFormElement>(null);
  const [progress, setProgress] = useState("");
  const [done, setDone] = useState("");
  const [errors, setErrors] = useState<string[]>([]);

  async function upload(fd: FormData) {
    const files = fd.getAll("photos").filter((f): f is File => f instanceof File && f.size > 0);
    if (!files.length) return setErrors(["Choose at least one photo."]);
    setErrors([]);
    setDone("");
    const failed: string[] = [];
    for (const [i, file] of files.entries()) {
      setProgress(`Adding ${i + 1} of ${files.length}…`);
      const one = new FormData();
      one.set("title", String(fd.get("title") ?? ""));
      one.set("deliveredOn", String(fd.get("deliveredOn") ?? ""));
      try {
        one.set("photo", await shrinkImage(file, 2000, 0.9));
        const r = await addDesign(one);
        if (r) failed.push(`${file.name}: ${r.error}`);
      } catch {
        failed.push(`${file.name}: couldn't be sent. Check your connection and try again.`);
      }
    }
    const added = files.length - failed.length;
    setProgress("");
    setErrors(failed);
    if (added) {
      setDone(`${added} ${added === 1 ? "design" : "designs"} ${needsApproval ? "sent for approval" : "added"}.`);
      form.current?.reset();
    }
  }

  return (
    <form
      ref={form}
      onSubmit={(e) => {
        e.preventDefault();
        upload(new FormData(e.currentTarget));
      }}
      className="mt-6 space-y-4 rounded-2xl border border-foreground/10 p-5 shadow-sm"
    >
      <h2 className="text-lg font-bold">Add designs</h2>
      <div className="grid gap-4 sm:grid-cols-[2fr_2fr_1fr]">
        <label className="block space-y-1">
          <span className="text-xs font-semibold text-foreground/70">Photos (you can choose several)</span>
          <input name="photos" type="file" multiple accept={IMAGE_TYPES.join(",")} className={inputCls} />
        </label>
        <label className="block space-y-1">
          <span className="text-xs font-semibold text-foreground/70">Name (optional)</span>
          <input name="title" maxLength={DESIGN_TITLE_MAX} placeholder="e.g. Cricket jersey, Royal Tuskers" className={inputCls} />
        </label>
        <label className="block space-y-1">
          <span className="text-xs font-semibold text-foreground/70">Delivered on</span>
          <input name="deliveredOn" type="date" required defaultValue={today} className={inputCls} />
        </label>
      </div>
      <p className="text-xs text-foreground/60">
        JPG, PNG or WebP. Photos are made smaller automatically. {needsApproval ? "Once staff approve them, everyone" : "Everyone"} can see them on the website, so check that customers are happy with any names or faces in them.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={progress !== ""} className="rounded-lg bg-accent px-5 py-2.5 text-sm font-bold text-accent-foreground hover:bg-accent-hover disabled:opacity-60">
          {progress || "Add designs"}
        </button>
        {done && <span role="status" className="text-sm font-semibold text-green-700 dark:text-green-400">{done}</span>}
      </div>
      {errors.length > 0 && (
        <ul role="alert" className="space-y-1 text-sm font-medium text-danger">
          {errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
    </form>
  );
}
