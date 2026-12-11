import type { ReactNode } from "react";
import { CONTACT_EMAIL, CONTACT_PHONES, FACTORY_ADDRESS, displayPhone } from "@/lib/contact";

// Shared layout for the policy pages (privacy, shipping, returns, terms): dark title band, then readable text.
export default function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <main className="flex-1">
      <section className="bg-neutral-950 text-white">
        <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
          <p className="text-sm font-semibold text-gold-light">Policies</p>
          <h1 className="mt-2 text-4xl font-black tracking-tight sm:text-5xl">{title}</h1>
          <p className="mt-4 text-neutral-300">Last updated {updated}</p>
        </div>
      </section>
      <article className="mx-auto max-w-3xl space-y-10 px-4 py-14 leading-relaxed text-foreground/80 sm:px-6">{children}</article>
    </main>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-2xl font-black tracking-tight text-foreground">{title}</h2>
      {children}
    </section>
  );
}

export function Bullets({ children }: { children: ReactNode }) {
  return <ul className="list-disc space-y-2 pl-5">{children}</ul>;
}

// Business name, address, email and phone, for the "Contact us" section at the end of each policy.
export function ContactBlock() {
  return (
    <address className="rounded-2xl border border-foreground/10 bg-foreground/3 p-5 not-italic">
      <strong className="text-foreground">Prostyle Sports Wear</strong>
      <br />
      {FACTORY_ADDRESS[0]}
      <br />
      {FACTORY_ADDRESS[1]}
      <br />
      Email:{" "}
      <a href={`mailto:${CONTACT_EMAIL}`} className="font-semibold text-accent-ink hover:underline">
        {CONTACT_EMAIL}
      </a>
      <br />
      Phone: +91 {displayPhone(CONTACT_PHONES[0])}
    </address>
  );
}
