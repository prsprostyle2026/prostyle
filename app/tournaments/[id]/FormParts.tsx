// Pieces shared by the player and team registration forms.
import type { ReactNode } from "react";
import { rupees } from "@/lib/format";
import { Icon } from "../ui";

export const inputCls =
  "w-full rounded-lg border border-foreground/15 bg-background px-3 py-2.5 text-sm shadow-sm outline-none transition placeholder:text-foreground/35 focus:border-accent focus:ring-2 focus:ring-accent/30";
export const fileCls =
  "block w-full rounded-lg border border-dashed border-foreground/20 bg-foreground/[0.02] p-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-accent/15 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-accent-ink hover:border-accent/50 hover:file:bg-accent/25";

export function Field({ label, required, hint, children }: { label: string; required?: boolean; hint?: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-semibold text-foreground/75">
        {label}
        {required && <span className="text-danger"> *</span>}
        {hint && <span className="font-normal text-foreground/50"> · {hint}</span>}
      </span>
      {children}
    </label>
  );
}

// The UPI QR, UPI ID and pay button for the entry fee.
export function PaymentPanel({ entryFee, unit, upiId, upiQrUrl, tournamentName }: {
  entryFee: number;
  unit: "player" | "team";
  upiId: string;
  upiQrUrl: string | null;
  tournamentName: string;
}) {
  const upiLink = upiId
    ? `upi://pay?${new URLSearchParams({ pa: upiId, pn: "Prostyle Sports Wear", am: entryFee.toFixed(2), cu: "INR", tn: tournamentName.slice(0, 50) })}`
    : null;
  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
      {upiQrUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- uploaded QR served from /files
        <img src={upiQrUrl} alt="UPI QR code for payment" className="h-44 w-44 shrink-0 self-center rounded-xl border border-neutral-300 bg-white object-contain p-1.5 shadow-sm" />
      )}
      <div className="space-y-3 text-sm">
        <p className="text-3xl font-black tracking-tight">
          {rupees(entryFee)} <span className="text-sm font-semibold text-neutral-600">per {unit}</span>
        </p>
        <p className="text-neutral-700">Scan with any UPI app (GPay, PhonePe, Paytm) and pay the exact amount.</p>
        {upiId && (
          <p className="inline-flex items-center gap-2 rounded-lg bg-white px-3 py-1.5 ring-1 ring-neutral-200">
            <span className="text-neutral-500">UPI ID</span>
            <span className="select-all font-mono font-bold">{upiId}</span>
          </p>
        )}
        {upiLink && (
          <a href={upiLink} className="flex w-full items-center justify-center gap-2 rounded-lg bg-neutral-900 px-4 py-2.5 text-sm font-bold text-white sm:hidden">
            Pay with a UPI app <Icon name="arrow" className="h-4 w-4" />
          </a>
        )}
        <p className="text-xs text-neutral-600">Take a screenshot of the success screen; you&apos;ll upload it in the next step.</p>
      </div>
    </div>
  );
}

export function SuccessCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div role="status" className="rounded-2xl border border-green-600/30 bg-green-600/5 p-6 text-center sm:p-8">
      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-green-600 text-white shadow-lg shadow-green-600/30">
        <Icon name="check" className="h-7 w-7" />
      </span>
      <p className="mt-4 text-xl font-black">{title}</p>
      <div className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-foreground/70">{children}</div>
    </div>
  );
}

// Consent, error and submit button at the end of a form.
export function SubmitBar({ consent, error, busy, label, busyLabel, note }: {
  consent: ReactNode;
  error: ReactNode;
  busy: boolean;
  label: string;
  busyLabel: string;
  note?: ReactNode;
}) {
  return (
    <div className="space-y-4 rounded-2xl border border-foreground/10 bg-foreground/[0.02] p-4 sm:p-5">
      <label className="flex items-start gap-3 text-sm">
        <input name="consent" type="checkbox" required className="mt-0.5 h-4 w-4 shrink-0 accent-accent" />
        <span className="leading-relaxed text-foreground/80">{consent}</span>
      </label>
      {error && (
        <p role="alert" className="rounded-lg border border-danger/30 bg-danger/5 px-3 py-2 text-sm font-medium text-danger">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-accent px-6 py-3.5 text-sm font-black uppercase tracking-wider text-accent-foreground shadow-md shadow-accent/20 transition hover:bg-accent-hover disabled:opacity-60"
      >
        {busy ? busyLabel : label}
        {!busy && <Icon name="arrow" className="h-4 w-4" />}
      </button>
      {note}
      <p className="flex items-center justify-center gap-1.5 text-xs text-foreground/55">
        <Icon name="shield" className="h-3.5 w-3.5" /> Your documents are private and seen only by Prostyle staff.
      </p>
    </div>
  );
}
