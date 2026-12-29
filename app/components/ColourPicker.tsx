"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { DESIGN_IMAGE, DESIGNS } from "@/lib/designs";
import { useTopicWhileVisible } from "./whatsappTopic";

// One catalogue design for each colour. `glow` is the light behind the photo.
const COLOURS = [
  { name: "Red", no: "07", glow: "#dc2626" },
  { name: "Orange", no: "43", glow: "#f4511e" },
  { name: "Yellow", no: "05", glow: "#eab308" },
  { name: "Lime", no: "20", glow: "#a3d921" },
  { name: "Teal", no: "16", glow: "#14a38b" },
  { name: "Sky blue", no: "48", glow: "#22b8e6" },
  { name: "Royal blue", no: "50", glow: "#2546d8" },
  { name: "Pink", no: "19", glow: "#db2777" },
];

// Tap a colour to see a catalogue design in it.
export default function ColourPicker() {
  const [i, setI] = useState(0);
  const colour = COLOURS[i];
  const section = useRef<HTMLElement>(null);
  useTopicWhileVisible(section, `Design ${colour.no} from your catalogue`);

  return (
    <section ref={section} aria-labelledby="designs-heading" className="relative overflow-clip bg-neutral-950 text-white">
      <div
        aria-hidden
        className="pointer-events-none absolute -right-1/4 top-1/2 aspect-square w-[110%] -translate-y-1/2 rounded-full opacity-50 blur-3xl transition-colors duration-700 [mask-image:radial-gradient(closest-side,black,transparent)] lg:w-[75%]"
        style={{ backgroundColor: colour.glow }}
      />
      <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 py-20 sm:px-6 lg:grid-cols-[1fr_1.35fr] lg:gap-14 lg:py-28">
        <div className="reveal">
          <p className="text-sm font-semibold text-gold-light">Ready-made designs</p>
          <h2 id="designs-heading" className="mt-2 text-balance text-4xl font-black uppercase italic leading-[0.95] tracking-tight sm:text-6xl">
            Pick a colour. Make it yours.
          </h2>
          <p className="mt-4 text-lg leading-relaxed text-neutral-200">
            Start from one of {DESIGNS.length} catalogue designs. We change the colours and add your names, numbers and logos.
          </p>
          <fieldset className="mt-8">
            <legend className="text-sm font-semibold">
              Colour: <span aria-live="polite">{colour.name}</span>
            </legend>
            <div className="mt-3 flex flex-wrap gap-2.5">
              {COLOURS.map((c, n) => (
                <label key={c.no} className="relative h-11 w-11 cursor-pointer">
                  <input type="radio" name="kit-colour" checked={n === i} onChange={() => setI(n)} aria-label={c.name} className="peer absolute inset-0 h-full w-full cursor-pointer opacity-0" />
                  <span
                    aria-hidden
                    className="pointer-events-none block h-full w-full rounded-full border-2 border-white/40 transition-transform peer-checked:scale-90 peer-checked:border-white peer-checked:ring-2 peer-checked:ring-white peer-checked:ring-offset-2 peer-checked:ring-offset-neutral-950 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-8 peer-focus-visible:outline-gold-light"
                    style={{ backgroundColor: c.glow }}
                  />
                </label>
              ))}
            </div>
          </fieldset>
        </div>
        <div>
          <div className="relative overflow-hidden rounded-3xl bg-white shadow-2xl" style={{ aspectRatio: `${DESIGN_IMAGE.width} / ${DESIGN_IMAGE.height}` }}>
            {/* All the photos sit on top of each other, so changing colour is instant. */}
            {COLOURS.map((c, n) => (
              <Image
                key={c.no}
                src={`/designs/${c.no}.jpg`}
                alt={n === i ? `Design ${c.no} in ${c.name.toLowerCase()}, front and back` : ""}
                aria-hidden={n !== i}
                fill
                sizes="(min-width: 1280px) 700px, (min-width: 1024px) 55vw, 100vw"
                className={`object-cover transition duration-500 motion-reduce:transition-none ${n === i ? "" : "scale-105 opacity-0"}`}
              />
            ))}
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <p className="mr-auto w-full text-lg font-black italic sm:w-auto">Design {colour.no}</p>
            <Link href="/designs" className="rounded-full border border-white/50 px-5 py-2.5 text-sm font-semibold hover:bg-white/10">
              See all {DESIGNS.length}
            </Link>
            {/* A full page load, so the enquiry form picks up the design number. */}
            <a href={`/?design=${colour.no}#enquire`} className="rounded-full bg-gold-light px-5 py-2.5 text-sm font-bold text-black hover:bg-white">
              Get a quote for this
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
