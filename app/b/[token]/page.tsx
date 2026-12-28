import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import BillSheet from "@/app/bill/BillSheet";
import { COPY_LABELS } from "@/app/bill/docTypes";
import { pdfFileName } from "@/app/bill/pdf";
import FitToWidth from "@/app/components/FitToWidth";
import SharePdfButtons from "@/app/components/SharePdfButtons";
import { docIdFromToken } from "@/lib/bill-link";
import { CONTACT_PHONES, displayPhone, telHref } from "@/lib/contact";
import { getBalanceBefore, getDocument } from "@/lib/documents";

// Nothing about the bill goes in the title or preview: WhatsApp shows them in the chat.
export const metadata: Metadata = {
  title: "Your document from Prostyle Sports Wear",
  description: "View, download or print your document.",
  robots: { index: false, follow: false },
  referrer: "no-referrer", // don't pass the private address on to other sites
};

// What a customer sees from the link staff send them. No sign-in: whoever has the link can open this
// one document. It always shows the latest saved version.
export default function CustomerBillPage({ params }: PageProps<"/b/[token]">) {
  return (
    <Suspense fallback={<p className="flex-1 p-8 text-center text-sm text-foreground/60">Loading…</p>}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/b/[token]">["params"] }) {
  const { token } = await params;
  const id = docIdFromToken(token);
  const doc = id ? await getDocument(id) : null;
  if (!doc) notFound();
  const previousBalance = doc.docType === "Customer Bill" ? await getBalanceBefore(doc.id) : 0;

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 sm:px-6 sm:py-8 print:max-w-none print:p-0">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <h1 className="text-xl font-black">{doc.docType}</h1>
          <p className="font-mono text-sm font-semibold text-foreground/70">{doc.number}</p>
        </div>
        {!doc.voided && (
          <SharePdfButtons
            key={doc.updatedAt ?? ""}
            fileName={pdfFileName(doc.number, doc.customer.name)}
            title={`${doc.docType} ${doc.number}`}
            download
          />
        )}
      </div>
      {doc.voided && (
        <p role="status" className="mb-4 rounded-xl border border-danger/40 bg-danger/10 p-3 text-sm font-semibold text-danger print:hidden">
          This {doc.docType.toLowerCase()} was cancelled. Please don&apos;t pay against it.
        </p>
      )}
      <FitToWidth>
        {/* Only what's printed: staff names, who received the money and the reason for cancelling stay private. */}
        <BillSheet
          doc={{
            docType: doc.docType,
            copyLabel: COPY_LABELS[0],
            number: doc.number,
            date: doc.date,
            dueDate: doc.dueDate,
            business: doc.business,
            customer: doc.customer,
            items: doc.items,
            applyGst: doc.applyGst,
            roundOff: doc.roundOff,
            paid: doc.paid,
            discount: doc.discount,
            paymentNote: [doc.paymentMethod, doc.paymentNote].filter(Boolean).join(" · "),
            previousBalance,
            signature: doc.signature,
            voidReason: doc.voided ? "" : null,
          }}
        />
      </FitToWidth>
      <p className="mt-6 text-center text-sm text-foreground/60 print:hidden">
        Questions? Call <a href={telHref(CONTACT_PHONES[0])} className="font-semibold text-accent-ink hover:underline">{displayPhone(CONTACT_PHONES[0])}</a>
      </p>
    </main>
  );
}
