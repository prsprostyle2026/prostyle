import type { Metadata } from "next";
import LegalPage, { Bullets, ContactBlock, Section } from "../components/LegalPage";

export const metadata: Metadata = {
  title: "Shipping Policy: Prostyle Sports Wear",
  description: "How Prostyle Sports Wear produces, dispatches and delivers custom sportswear and school uniform orders across India.",
};

// Every order is made to order, so "shipping" covers production time as well as delivery.
export default function ShippingPage() {
  return (
    <LegalPage title="Shipping policy" updated="11 December 2026">
      <p>
        Every Prostyle order is made to order in our Bengaluru factory. This policy explains how long production takes,
        how we deliver, and what to do if something goes wrong in transit.
      </p>

      <Section title="Production time">
        <p>
          Production starts once you have approved the design and size list and paid the advance. Orders are completed
          and dispatched within the same day to 5 days, whatever the design or fabric. We confirm the expected dispatch
          date with your quotation.
        </p>
      </Section>

      <Section title="Where we deliver">
        <p>We deliver to customers across India, to the address you give us when you confirm your order.</p>
      </Section>

      <Section title="Delivery time and charges">
        <Bullets>
          <li>Delivery time after dispatch depends on your location and the courier or transport service used.</li>
          <li>Delivery charges, if any, are included in your quotation, so there are no surprises later.</li>
          <li>Once your order is dispatched, we share the dispatch and tracking details with you.</li>
        </Bullets>
      </Section>

      <Section title="Your delivery address">
        <p>
          Please check that the delivery address, contact name and phone number are complete and correct. We are not
          responsible for delays or losses caused by an incorrect or incomplete address. If a parcel is returned to us
          because of this, re-delivery may be charged.
        </p>
      </Section>

      <Section title="Damaged or missing parcels">
        <p>
          Please check your parcel when it arrives. If the package is damaged, or pieces are missing, tell us within 48
          hours of delivery with photos of the parcel and its contents. We will look into it with the courier and make
          it right. See our returns policy for problems with the products themselves.
        </p>
      </Section>

      <Section title="Contact us">
        <p>For any question about your delivery, contact:</p>
        <ContactBlock />
      </Section>
    </LegalPage>
  );
}
