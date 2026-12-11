import type { Metadata } from "next";
import LegalPage, { Bullets, ContactBlock, Section } from "../components/LegalPage";

export const metadata: Metadata = {
  title: "Returns & Replacements: Prostyle Sports Wear",
  description: "Prostyle Sports Wear's returns and replacement policy for custom-made sportswear and school uniforms.",
};

export default function ReturnsPage() {
  return (
    <LegalPage title="Returns & replacements" updated="11 December 2026">
      <p>
        Every Prostyle garment is made to order with your design, names, numbers and sizes, so it can&apos;t be resold.
        That&apos;s why we can&apos;t accept returns for a change of mind. But if we get something wrong, we will put it
        right.
      </p>

      <Section title="What we replace or repair">
        <p>We will reprint, repair or replace the affected pieces, free of charge, if:</p>
        <Bullets>
          <li>a piece has a manufacturing defect, such as faulty stitching or a printing fault;</li>
          <li>the print doesn&apos;t match the design you approved (wrong name, number, logo or layout); or</li>
          <li>we sent the wrong size or quantity compared with the size list you approved.</li>
        </Bullets>
      </Section>

      <Section title="What we can't accept">
        <Bullets>
          <li>Change of mind after the design has been approved.</li>
          <li>Size or spelling mistakes in the size list or details you approved.</li>
          <li>
            Small differences in colour between the screen mock-up and the printed fabric. Sublimation colours and
            pre-dyed fabric colours may not match 100%, and mock-ups are for reference only.
          </li>
          <li>Small measurement differences within our size guide&apos;s tolerance of about ½ inch.</li>
          <li>Wear and tear, or damage from washing or use against the care instructions.</li>
          <li>Pieces that have been worn, washed or altered, except to show a defect.</li>
        </Bullets>
      </Section>

      <Section title="How to report a problem">
        <Bullets>
          <li>Contact us within 7 days of delivery.</li>
          <li>Send your order or invoice number, the pieces affected, and clear photos of the problem.</li>
          <li>Keep the pieces unused until we have reviewed the problem. We may ask you to send them back.</li>
        </Bullets>
        <p>
          Once we confirm the problem, we will reprint or replace the affected pieces as quickly as possible and cover
          the cost of sending them back to you.
        </p>
      </Section>

      <Section title="Refunds">
        <p>
          If we can&apos;t fix a problem that is our fault, we will refund the amount paid for the affected pieces to
          your original payment method (UPI or bank account). For refunds of an advance when an order is cancelled,
          see our terms of service.
        </p>
      </Section>

      <Section title="Contact us">
        <p>To report a problem with your order, contact:</p>
        <ContactBlock />
      </Section>
    </LegalPage>
  );
}
