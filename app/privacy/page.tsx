import type { Metadata } from "next";
import type { ReactNode } from "react";
import { CONTACT_EMAIL, CONTACT_PHONES, FACTORY_ADDRESS, displayPhone } from "@/lib/contact";

export const metadata: Metadata = {
  title: "Privacy Policy: Prostyle Sports Wear",
  description: "How Prostyle Sports Wear collects, uses and protects the personal information you share with us.",
};

const UPDATED = "11 December 2026";

// Public privacy policy. Keep it in step with what the site actually collects (enquiry form,
// tournament registrations, staff sign-in cookie) whenever a form changes.
export default function PrivacyPage() {
  return (
    <main className="flex-1">
      <section className="bg-neutral-950 text-white">
        <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
          <p className="text-sm font-semibold text-gold-light">Legal</p>
          <h1 className="mt-2 text-4xl font-black tracking-tight sm:text-5xl">Privacy policy</h1>
          <p className="mt-4 text-neutral-300">Last updated {UPDATED}</p>
        </div>
      </section>

      <article className="mx-auto max-w-3xl space-y-10 px-4 py-14 leading-relaxed text-foreground/80 sm:px-6">
        <p>
          Prostyle Sports Wear (&quot;Prostyle&quot;, &quot;we&quot;, &quot;us&quot;) respects your privacy. This policy explains what
          personal information we collect through this website, why we collect it, and the choices you have. It follows
          India&apos;s Digital Personal Data Protection Act, 2023.
        </p>

        <Section title="What we collect">
          <p>We only collect what you give us through our forms:</p>
          <ul className="list-disc space-y-2 pl-5">
            <li>
              <strong>Wholesale enquiries:</strong> your name, mobile number, team or organisation, email address, the
              product and quantity you&apos;re interested in, and your message.
            </li>
            <li>
              <strong>Tournament registrations:</strong> the player&apos;s name, mobile number and email; cricket profile
              (playing role, batting and bowling style, city, previous team, achievements); jersey size, name and
              number; an Aadhaar card and a photo for verification; and proof of the entry-fee payment (UPI transaction
              ID or screenshot). Corporate team registrations also include the company name, employee ID and company
              ID card of each player.
            </li>
          </ul>
          <p>
            We don&apos;t use advertising or tracking cookies. The only cookie this site sets is a sign-in cookie for our
            own staff.
          </p>
        </Section>

        <Section title="How we use it">
          <ul className="list-disc space-y-2 pl-5">
            <li>To reply to your enquiry, send mock-ups and quotations, and process and deliver your order.</li>
            <li>To issue GST invoices and keep the business records the law requires.</li>
            <li>
              To run our tournaments: verifying players and payments, forming teams and organising the player auction.
              Player names and photos may be shown at the tournament and on the auction screen.
            </li>
            <li>To contact you about your order or registration.</li>
          </ul>
          <p>We don&apos;t sell your information, and we don&apos;t use it for anything you haven&apos;t shared it for.</p>
        </Section>

        <Section title="Who can see it">
          <p>
            Only Prostyle staff who need it to handle your enquiry, order or registration. We share details with others
            only when needed to deliver what you asked for (for example, your name, phone number and address with a
            courier), or when the law requires it.
          </p>
          <p>
            Aadhaar cards, ID cards and payment proofs are used only for verification and are never shown publicly.
          </p>
        </Section>

        <Section title="How long we keep it">
          <p>
            We keep your information for as long as we need it for the purposes above, and for as long as tax and
            accounting laws require us to keep business records. After that it is deleted.
          </p>
        </Section>

        <Section title="Your rights">
          <p>You can ask us to:</p>
          <ul className="list-disc space-y-2 pl-5">
            <li>tell you what personal information we hold about you,</li>
            <li>correct or update it,</li>
            <li>delete it, unless we must keep it by law, or</li>
            <li>stop contacting you.</li>
          </ul>
          <p>Write to us at the address below and we&apos;ll respond as soon as we can.</p>
        </Section>

        <Section title="Keeping it safe">
          <p>
            We store your information on our own systems, protect access with staff passwords, and limit it to the
            people who need it. No system is perfectly secure, but we take reasonable care to protect your data.
          </p>
        </Section>

        <Section title="Changes to this policy">
          <p>If we change how we handle personal information, we&apos;ll update this page and the date at the top.</p>
        </Section>

        <Section title="Contact us">
          <p>For any question or request about your personal information, contact:</p>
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
        </Section>
      </article>
    </main>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-2xl font-black tracking-tight text-foreground">{title}</h2>
      {children}
    </section>
  );
}
