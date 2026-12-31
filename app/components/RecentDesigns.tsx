"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

type Item = { id: string; src: string; width: number; height: number; title: string; when: string };

// Photos of delivered work: one row that scrolls sideways on the home page, a grid on /delivered.
// Tapping one opens it large.
export default function RecentDesigns({ items, row = false }: { items: Item[]; row?: boolean }) {
  const [open, setOpen] = useState<number | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const current = open === null ? null : items[open];

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open !== null && !d.open) d.showModal();
    if (open === null && d.open) d.close();
  }, [open]);

  const step = (by: number) => setOpen((i) => (i === null ? i : (i + by + items.length) % items.length));
  const navCls = "rounded-md border border-neutral-300 px-4 py-2 text-sm font-semibold hover:bg-neutral-100";

  return (
    <>
      {/* In the row, the last photo on screen is cut off so it's clear there is more to scroll to. */}
      <ul className={row ? "mt-8 flex snap-x gap-4 overflow-x-auto pb-4 [scrollbar-width:thin]" : "mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"}>
        {items.map((d, i) => (
          <li key={d.id} className={row ? "w-[78vw] shrink-0 snap-start sm:w-[22rem]" : ""}>
            <button
              type="button"
              onClick={() => setOpen(i)}
              className="group flex h-full w-full flex-col overflow-hidden rounded-xl border border-foreground/10 bg-background text-left shadow-sm transition hover:shadow-lg focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
            >
              {/* Designs are usually front and back side by side (3:2). Any other shape is shown whole too, never cropped. */}
              <span className="relative block aspect-[3/2] w-full overflow-hidden bg-white">
                <Image
                  src={d.src}
                  alt={d.title || `Design delivered ${d.when}`}
                  fill
                  sizes="(min-width: 1024px) 420px, (min-width: 640px) 50vw, 100vw"
                  className="object-contain transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </span>
              <span className="block w-full px-3 py-2.5">
                {d.title && <span className="block truncate text-sm font-bold">{d.title}</span>}
                <span className="block text-xs text-foreground/60">Delivered {d.when}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>

      <dialog
        ref={dialog}
        onClose={() => setOpen(null)}
        onClick={(e) => e.target === e.currentTarget && setOpen(null)}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") step(1);
          if (e.key === "ArrowLeft") step(-1);
        }}
        aria-label={current?.title || "Recently delivered design"}
        className="m-auto w-[min(100vw-2rem,56rem)] max-w-none rounded-2xl bg-white p-0 text-neutral-900 shadow-2xl backdrop:bg-black/80"
      >
        {current && (
          <div>
            <div className="flex items-center justify-between gap-3 border-b border-neutral-200 px-4 py-3">
              <p className="min-w-0">
                <span className="block truncate font-black">{current.title || "Recently delivered"}</span>
                <span className="block text-xs text-neutral-500">Delivered {current.when}</span>
              </p>
              <button type="button" onClick={() => setOpen(null)} className={navCls}>Close</button>
            </div>
            <Image
              key={current.id}
              src={current.src}
              alt={current.title || `Design delivered ${current.when}`}
              width={current.width}
              height={current.height}
              sizes="(min-width: 960px) 896px, 100vw"
              className="mx-auto h-auto max-h-[65vh] w-auto max-w-full bg-neutral-100 object-contain"
            />
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200 px-4 py-3">
              <div className="flex gap-2">
                <button type="button" onClick={() => step(-1)} className={navCls}>← Previous</button>
                <button type="button" onClick={() => step(1)} className={navCls}>Next →</button>
              </div>
              <Link href="/#enquire" onClick={() => setOpen(null)} className="w-full rounded-md bg-gold px-5 py-2.5 text-center text-sm font-bold text-black hover:bg-gold-light sm:w-auto">
                Get something like this
              </Link>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
