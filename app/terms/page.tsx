import type { Metadata } from "next";
import Link from "next/link";
import LegalPage, { Bullets, ContactBlock, Section } from "../components/LegalPage";

export const metadata: Metadata = {
  title: "Terms of Service: Prostyle Sports Wear",
  description: "The terms for orders, payments, designs and tournaments with Prostyle Sports Wear.",
};

const link = "font-semibold text-accent-ink hover:underline";

export default function TermsPage() {
  return (
    <LegalPage title="Terms of service" updated="11 December 2026">
      <p>
        These terms apply when you use this website, place an order with Prostyle Sports Wear (&quot;Prostyle&quot;,
        &quot;we&quot;, &quot;us&quot;), or register for one of our tournaments. By placing an order or registering, you agree
        to them.
      </p>

      <Section title="Quotations and orders">
        <Bullets>
          <li>
            Quotations are based on the product, fabric, design, quantity and sizes you share with us. If any of these
            change, the price and delivery date may change too.
          </li>
          <li>The minimum order is 5 pieces.</li>
          <li>
            An order is confirmed when you approve the final design and size list and pay the advance. Please check
            names, numbers, spellings and sizes carefully before approving: we produce exactly what you approve.
          </li>
        </Bullets>
      </Section>

      <Section title="Prices and payment">
        <Bullets>
          <li>Prices are in Indian rupees. Every order is billed with a GST invoice.</li>
          <li>We accept payment by UPI and net banking.</li>
          <li>
            The balance is payable as agreed in your quotation, and before dispatch unless we have agreed otherwise in
            writing.
          </li>
        </Bullets>
      </Section>

      <Section title="Designs, logos and artwork">
        <Bullets>
          <li>
            You confirm that you own, or have permission to use, every logo, name, image and design you send us. You
            are responsible for any claim that arises from using them.
          </li>
          <li>We may decline to print artwork that is offensive, unlawful or infringes someone else&apos;s rights.</li>
          <li>
            Digital mock-ups are for reference only. Sublimation colours and pre-dyed fabric colours may not match the
            screen 100%.
          </li>
        </Bullets>
      </Section>

      <Section title="Sizes">
        <p>
          Sizes follow our{" "}
          <Link href="/size-guide" className={link}>
            size guide
          </Link>
          . Measurements may vary by about ½ inch. You are responsible for the sizes in the size list you approve.
        </p>
      </Section>

      <Section title="Production and delivery">
        <p>
          Orders are completed and dispatched within the same day to 5 days of confirmation. Delivery dates are
          estimates: we are not responsible for delays caused by couriers or events outside our control. See our{" "}
          <Link href="/shipping" className={link}>
            shipping policy
          </Link>
          .
        </p>
      </Section>

      <Section title="Changes and cancellations">
        <Bullets>
          <li>You can change or cancel an order free of charge until production starts.</li>
          <li>Once production has started, the order can&apos;t be cancelled, because every piece is made for you.</li>
        </Bullets>
      </Section>

      <Section title="Returns and replacements">
        <p>
          If something is wrong with your order, see our{" "}
          <Link href="/returns" className={link}>
            returns and replacements policy
          </Link>
          .
        </p>
      </Section>

      <Section title="Tournaments">
        <Bullets>
          <li>
            Each tournament&apos;s dates, venue, entry fee and rules are shown on its page. Registration is confirmed only
            after we verify the player&apos;s details and payment.
          </li>
          <li>We may reject a registration that is incomplete, incorrect or doesn&apos;t meet the tournament&apos;s rules.</li>
          <li>
            Player names and photos may be shown at the tournament, on the auction screen and on a player list or live auction page the organiser may share, as explained in our{" "}
            <Link href="/privacy" className={link}>
              privacy policy
            </Link>
            .
          </li>
        </Bullets>
      </Section>

      <Section title="Using this website">
        <p>
          The text, photos, designs and logos on this website belong to Prostyle and may not be copied for commercial use
          without our permission. We try to keep everything on the site accurate, but product photos and mock-ups are
          for illustration.
        </p>
      </Section>

      <Section title="Our liability">
        <p>
          Our total liability for any order is limited to the amount you paid for that order. We are not liable for
          indirect losses, such as lost business or event costs.
        </p>
      </Section>

      <Section title="Governing law">
        <p>These terms are governed by the laws of India. Any dispute will be handled by the courts in Bengaluru, Karnataka.</p>
      </Section>

      <Section title="Contact us">
        <p>For any question about these terms, contact:</p>
        <ContactBlock />
      </Section>
    </LegalPage>
  );
}
