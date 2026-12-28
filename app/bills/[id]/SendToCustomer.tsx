"use client";

import { useState } from "react";
import { isValidPhone } from "@/app/bill/phone";
import { displayDate } from "@/app/bill/BillSheet";
import { isBillingType } from "@/app/bill/docTypes";
import { openWhatsApp, publicBase } from "@/app/components/whatsapp";
import type { DocRecord } from "@/lib/documents";
import { rupees } from "@/lib/format";

function message(doc: DocRecord, pending: number, link: string) {
  const lines = [
    `Dear ${doc.customer.name.trim() || "Customer"},`,
    "",
    `Here is your ${doc.docType} *${doc.number}* dated ${displayDate(doc.date)} from Prostyle Sports Wear.`,
    "",
    `Amount: *${rupees(doc.total)}*`,
  ];
  if (doc.paid > 0) lines.push(`Paid: ${rupees(doc.paid)}`);
  if (doc.discount > 0) lines.push(`Discount: ${rupees(doc.discount)}`);
  // Quotations and proformas aren't on the customer's account, so a balance would only confuse.
  if (isBillingType(doc.docType)) {
    if (pending > 0) lines.push(`Total pending balance: *${rupees(pending)}*`);
    else if (pending < 0) lines.push(`Your credit balance: *${rupees(-pending)}*`);
    else lines.push("No balance pending.");
  }
  lines.push("", `View or download: ${link}`, "", "Thank you!");
  return lines.join("\n");
}

// Opens WhatsApp with the message and private link filled in; staff check it and tap send there.
export default function SendToCustomer({ doc, pending, linkPath, siteUrl }: { doc: DocRecord; pending: number; linkPath: string; siteUrl: string }) {
  const [msg, setMsg] = useState("");
  const hasPhone = isValidPhone(doc.customer.phone);

  function link() {
    const base = publicBase(siteUrl);
    if (base) return base + linkPath;
    setMsg("Customers can't open links to this computer. Use the live website, or set SITE_URL to its address.");
    return null;
  }

  function send() {
    setMsg("");
    const url = link();
    if (url) openWhatsApp(doc.customer.phone, message(doc, pending, url));
  }

  async function copy() {
    setMsg("");
    const url = link();
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setMsg("Link copied. Anyone with it can open this document.");
    } catch {
      setMsg(`Couldn't copy. The link is ${url}`);
    }
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={send}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#128C4B] py-3 text-sm font-bold uppercase tracking-wider text-white hover:bg-[#0f7a41]"
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M21 11.5a8.5 8.5 0 0 1-12.6 7.4L3 20.5l1.6-5.2A8.5 8.5 0 1 1 21 11.5z" />
        </svg>
        Send on WhatsApp
      </button>
      <button type="button" onClick={copy} className="w-full rounded-lg border border-foreground/20 py-2.5 text-sm font-semibold hover:bg-foreground/5">
        Copy customer link
      </button>
      {!hasPhone && <p className="text-xs text-foreground/60">No valid mobile number on this document, so choose the contact in WhatsApp.</p>}
      {msg && <p role="status" className="break-words text-sm text-foreground/70">{msg}</p>}
    </div>
  );
}
