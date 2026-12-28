"use client";

import { openWhatsApp } from "@/app/components/whatsapp";

export default function SquadWhatsApp({ phone, text }: { phone: string; text: string }) {
  return (
    <button type="button" onClick={() => openWhatsApp(phone, text)} className="rounded-lg bg-[#1f8f4d] px-3 py-1.5 text-sm font-bold text-white hover:bg-[#187a40] print:hidden">
      Send on WhatsApp
    </button>
  );
}
