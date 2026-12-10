"use client";

import { useState } from "react";

const btn =
  "flex flex-1 items-center justify-center gap-2 rounded-lg bg-neutral-900 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60";

// Copy UPI ID / Save QR buttons. UPI apps decline "upi://pay" links to personal UPI IDs
// for security reasons, so players pay from inside their own UPI app instead.
export default function UpiActions({ upiId, upiQrUrl }: { upiId: string; upiQrUrl: string | null }) {
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(upiId);
    } catch {
      // Older browsers: fall back to a hidden textarea.
      const t = document.createElement("textarea");
      t.value = upiId;
      document.body.appendChild(t);
      t.select();
      document.execCommand("copy");
      t.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  async function saveQr() {
    if (!upiQrUrl) return;
    setSaving(true);
    try {
      const res = await fetch(upiQrUrl);
      if (!res.ok) throw new Error();
      const blob = await res.blob();
      const ext = blob.type.split("/")[1]?.replace("jpeg", "jpg") || "png";
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `upi-qr.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      window.open(upiQrUrl, "_blank"); // let them long-press and save it
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-2 sm:hidden">
      <div className="flex gap-2">
        {upiId && (
          <button type="button" onClick={copy} className={btn}>
            {copied ? "Copied ✓" : "Copy UPI ID"}
          </button>
        )}
        {upiQrUrl && (
          <button type="button" onClick={saveQr} disabled={saving} className={btn}>
            {saving ? "Saving…" : "Save QR"}
          </button>
        )}
      </div>
      <p className="text-xs text-neutral-600">
        {upiId
          ? "Open GPay / PhonePe / Paytm → Pay to UPI ID → paste the ID → enter the amount."
          : "Open GPay / PhonePe / Paytm → Scan QR → upload from gallery → enter the amount."}
        {upiId && upiQrUrl && " Or scan the saved QR from your gallery."}
      </p>
    </div>
  );
}
