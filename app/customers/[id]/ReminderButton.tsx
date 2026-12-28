"use client";

import { DEFAULT_BUSINESS } from "@/app/bill/docTypes";
import { isValidPhone } from "@/app/bill/phone";
import { openWhatsApp, publicBase } from "@/app/components/whatsapp";
import { rupees } from "@/lib/format";

// Reminds a customer of what they owe. Shown only while something is pending.
export default function ReminderButton({ name, phone, pending, latestBill, siteUrl }: {
  name: string;
  phone: string;
  pending: number;
  latestBill: { label: string; linkPath: string } | null; // null: only an opening balance is owed
  siteUrl: string;
}) {
  const hasPhone = isValidPhone(phone);

  function send() {
    const today = new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
    const b = DEFAULT_BUSINESS;
    const lines = [
      `Dear ${name.trim()},`,
      "",
      `This is a friendly reminder from Prostyle Sports Wear. Your pending balance as on ${today} is *${rupees(pending)}*.`,
      "",
      "You can pay by bank transfer:",
      `${b.accountHolder}, ${b.bank}`,
      `Account: ${b.accountNumber}`,
      `IFSC: ${b.ifsc}`,
    ];
    // On a computer without a public address the link wouldn't open, so the reminder goes without it.
    const base = publicBase(siteUrl);
    if (latestBill && base) lines.push("", `Or scan the payment QR on your latest bill (${latestBill.label}): ${base}${latestBill.linkPath}`);
    lines.push("", "If you have already paid, please ignore this message. Thank you!");
    openWhatsApp(phone, lines.join("\n"));
  }

  return (
    <button
      type="button"
      onClick={send}
      title={hasPhone ? undefined : "No valid mobile number saved: choose the contact in WhatsApp"}
      className="col-span-2 rounded-lg bg-[#128C4B] px-4 py-2.5 text-center text-sm font-bold text-white hover:bg-[#0f7a41]"
    >
      WhatsApp reminder
    </button>
  );
}
