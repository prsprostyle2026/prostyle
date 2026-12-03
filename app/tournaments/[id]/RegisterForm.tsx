"use client";

import Link from "next/link";
import { startTransition, useActionState, useState } from "react";
import { shrinkFormImages } from "@/app/components/shrinkImage";
import { rupees } from "@/lib/format";
import {
  AADHAAR_TYPES, BATTING_STYLES, BOWLING_STYLES, IMAGE_TYPES, JERSEY_SIZES, LIMITS, MAX_FILE_BYTES, PAYMENT_PROOF_TYPES, PLAYER_ROLES, PROFILE_LIMITS,
  fileSizeLabel,
} from "@/lib/tournament-options";
import { registerPlayer, type RegisterState } from "../actions";

const inputCls =
  "w-full rounded-md border border-foreground/15 bg-background px-3 py-2.5 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/30";
// File pickers on some phones filter by extension, so list both the types and the extensions.
const DOC_ACCEPT = [...AADHAAR_TYPES, ".jpg", ".jpeg", ".png", ".webp", ".pdf"].join(",");
const PROOF_ACCEPT = [...PAYMENT_PROOF_TYPES, ".jpg", ".jpeg", ".png", ".webp", ".pdf"].join(",");
const fileCls =
  "block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-accent/15 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-accent-ink hover:file:bg-accent/25";

export default function RegisterForm({
  tournamentId,
  tournamentName,
  entryFee,
  upiId,
  upiQrUrl,
  jerseyEnabled,
}: {
  tournamentId: string;
  tournamentName: string;
  entryFee: number;
  upiId: string;
  upiQrUrl: string | null;
  jerseyEnabled: boolean;
}) {
  const [state, dispatch, pending] = useActionState(
    async (prev: RegisterState, fd: FormData) => registerPlayer(tournamentId, prev, await shrinkFormImages(fd, ["aadhaar", "photo", "paymentProof"])),
    undefined,
  );
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [fileError, setFileError] = useState("");

  if (state?.ok) {
    return (
      <div role="status" className="rounded-2xl border border-accent/40 bg-background p-6">
        <p className="text-lg font-bold">You&apos;re registered{state.name ? `, ${state.name}` : ""}!</p>
        <p className="mt-2 text-sm text-foreground/70">
          We&apos;ve received your registration{state.tournament ? ` for ${state.tournament}` : ""}.{" "}
          {entryFee > 0 ? "We'll check your payment and confirm by phone or WhatsApp." : "We'll confirm by phone or WhatsApp."}
        </p>
      </div>
    );
  }

  const v = state?.ok === false ? state.values : undefined;
  const upiLink = upiId
    ? `upi://pay?${new URLSearchParams({ pa: upiId, pn: "Prostyle Sports Wear", am: entryFee.toFixed(2), cu: "INR", tn: tournamentName.slice(0, 50) })}`
    : null;

  // Catch the common mistakes before uploading anything.
  function checkFile(input: HTMLInputElement, allowed: readonly string[], label: string) {
    const f = input.files?.[0];
    if (!f) return "";
    if (!allowed.includes(f.type)) return `${label} must be ${allowed.includes("application/pdf") ? "a photo or a PDF" : "a photo"}.`;
    if (f.type === "application/pdf" && f.size > MAX_FILE_BYTES) return `${label} is too big (${fileSizeLabel(f.size)}). The limit is ${fileSizeLabel(MAX_FILE_BYTES)}.`;
    return "";
  }

  return (
    <form
      onSubmit={(e) => {
        // Submitted by hand (not <form action>) so the chosen files stay selected if there's an error.
        e.preventDefault();
        const form = e.currentTarget;
        const err =
          checkFile(form.elements.namedItem("aadhaar") as HTMLInputElement, AADHAAR_TYPES, "Aadhaar card") ||
          checkFile(form.elements.namedItem("photo") as HTMLInputElement, IMAGE_TYPES, "Player photo") ||
          (entryFee > 0 ? checkFile(form.elements.namedItem("paymentProof") as HTMLInputElement, PAYMENT_PROOF_TYPES, "Payment screenshot") : "");
        setFileError(err);
        if (err) return;
        const fd = new FormData(form);
        startTransition(() => dispatch(fd));
      }}
      className="space-y-5 rounded-2xl border border-foreground/10 bg-background p-5 sm:p-6"
    >
      {entryFee > 0 && (
        <div className="rounded-xl border border-gold/50 bg-gold-soft p-4 text-neutral-900">
          <p className="text-sm font-bold uppercase tracking-wider text-gold-dark">Step 1: Pay the entry fee</p>
          <p className="mt-1 text-2xl font-black">{rupees(entryFee)} <span className="text-sm font-semibold text-neutral-600">per player</span></p>
          <div className="mt-3 flex flex-wrap items-center gap-4">
            {upiQrUrl && (
              // eslint-disable-next-line @next/next/no-img-element -- uploaded QR served from /files
              <img src={upiQrUrl} alt="UPI QR code for payment" className="h-44 w-44 rounded-lg border border-neutral-300 bg-white object-contain p-1" />
            )}
            <div className="space-y-2 text-sm">
              <p>Scan the QR code with any UPI app (GPay, PhonePe, Paytm) and pay {rupees(entryFee)}.</p>
              {upiId && (
                <p>
                  UPI ID: <span className="select-all font-mono font-bold">{upiId}</span>
                </p>
              )}
              {upiLink && (
                <a href={upiLink} className="inline-block rounded-md bg-neutral-900 px-4 py-2 text-sm font-bold text-white sm:hidden">
                  Pay with a UPI app
                </a>
              )}
              <p className="text-neutral-600">Take a screenshot of the payment and note the UPI transaction ID (UTR); you&apos;ll need both below.</p>
            </div>
          </div>
        </div>
      )}

      <div>
        {entryFee > 0 && <p className="mb-3 text-sm font-bold uppercase tracking-wider text-accent-ink">Step 2: Player details</p>}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Player name" required>
            <input name="playerName" required minLength={2} maxLength={LIMITS.playerName} autoComplete="name" defaultValue={v?.playerName} className={inputCls} />
          </Field>
          <Field label="Mobile number" required>
            <input name="phone" type="tel" required inputMode="tel" maxLength={20} autoComplete="tel" placeholder="10-digit mobile" defaultValue={v?.phone} className={inputCls} />
          </Field>
          <Field label="Email" required>
            <input name="email" type="email" required maxLength={LIMITS.email} autoComplete="email" defaultValue={v?.email} className={inputCls} />
          </Field>
          {entryFee > 0 && (
            <Field label="UPI transaction ID (UTR)" required>
              <input
                name="paymentRef"
                required
                minLength={6}
                maxLength={LIMITS.paymentRef}
                autoComplete="off"
                placeholder="e.g. 412345678901"
                defaultValue={v?.paymentRef}
                className={inputCls}
              />
            </Field>
          )}
          {entryFee > 0 && (
            <div className="sm:col-span-2">
              <Field label="Payment screenshot" required>
                <input name="paymentProof" type="file" required accept={PROOF_ACCEPT} className={fileCls} />
              </Field>
              <p className="mt-1 text-xs text-foreground/60">
                The success screen from GPay, PhonePe, Paytm or your bank app showing {rupees(entryFee)} paid. Photo or PDF.
              </p>
            </div>
          )}
        </div>
      </div>

      <fieldset className="space-y-4">
        <legend className="text-sm font-bold uppercase tracking-wider text-accent-ink">Cricket profile (for the player auction)</legend>
        <div>
          <p className="mb-2 text-xs font-medium text-foreground/70">
            Player type<span className="text-danger"> *</span>
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {PLAYER_ROLES.map((r) => (
              <label key={r} className="cursor-pointer">
                <input type="radio" name="playerRole" value={r} required defaultChecked={v?.playerRole === r} className="peer sr-only" />
                <span className="flex h-full items-center justify-center rounded-lg border border-foreground/15 px-2 py-3 text-center text-sm font-semibold peer-checked:border-accent peer-checked:bg-accent/15 peer-checked:text-accent-ink peer-focus-visible:ring-2 peer-focus-visible:ring-accent/40">
                  {r}
                </span>
              </label>
            ))}
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Batting style" required>
            <select name="battingStyle" required defaultValue={v?.battingStyle ?? ""} className={inputCls}>
              <option value="" disabled>Choose…</option>
              {BATTING_STYLES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </Field>
          <Field label="Bowling style" required>
            <select name="bowlingStyle" required defaultValue={v?.bowlingStyle ?? ""} className={inputCls}>
              <option value="" disabled>Choose…</option>
              {BOWLING_STYLES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </Field>
          <Field label="Date of birth" required>
            <input name="dateOfBirth" type="date" required defaultValue={v?.dateOfBirth} className={inputCls} />
          </Field>
          <Field label="City / area" required>
            <input name="city" required maxLength={PROFILE_LIMITS.city} placeholder="e.g. Banashankari, Bengaluru" defaultValue={v?.city} className={inputCls} />
          </Field>
          <Field label="Current / previous team">
            <input name="previousTeam" maxLength={PROFILE_LIMITS.previousTeam} placeholder="Club, company or college team" defaultValue={v?.previousTeam} className={inputCls} />
          </Field>
          {jerseyEnabled && (
            <>
          <Field label="Jersey size" required>
            <select name="jerseySize" required defaultValue={v?.jerseySize ?? ""} className={inputCls}>
              <option value="" disabled>Choose…</option>
              {JERSEY_SIZES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </Field>
          <Field label="Name on jersey">
            <input name="jerseyName" maxLength={PROFILE_LIMITS.jerseyName} placeholder="e.g. RAHUL" defaultValue={v?.jerseyName} className={`${inputCls} uppercase`} />
          </Field>
          <Field label="Preferred jersey number">
            <input name="jerseyNumber" inputMode="numeric" pattern="\d{1,3}" maxLength={3} placeholder="e.g. 18" defaultValue={v?.jerseyNumber} className={inputCls} />
          </Field>
            </>
          )}
        </div>
        <Field label="Achievements / highlights">
          <textarea
            name="achievements"
            rows={3}
            maxLength={PROFILE_LIMITS.achievements}
            placeholder="Best scores, wickets, tournaments played, awards… Helps team owners at the auction."
            defaultValue={v?.achievements}
            className={inputCls}
          />
        </Field>
        {jerseyEnabled && (
        <p className="-mt-2 text-xs text-foreground/60">
          <Link href="/size-guide" target="_blank" className="font-semibold text-accent-ink hover:underline">Size chart</Link> for choosing the jersey size.
        </p>
        )}
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Field label="Aadhaar card (image or PDF)" required>
            <input name="aadhaar" type="file" required accept={DOC_ACCEPT} className={fileCls} />
          </Field>
          <p className="mt-1 text-xs text-foreground/60">A photo or scan of the card (JPG, PNG) or the e-Aadhaar PDF, up to {fileSizeLabel(MAX_FILE_BYTES)}.</p>
        </div>
        <Field label="Player photo" required>
          <div className="flex items-center gap-3">
            {photoPreview && (
              // eslint-disable-next-line @next/next/no-img-element -- local preview of the chosen file
              <img src={photoPreview} alt="" className="h-14 w-14 shrink-0 rounded-full object-cover ring-2 ring-accent/40" />
            )}
            <input
              name="photo"
              type="file"
              required
              accept={IMAGE_TYPES.join(",")}
              onChange={(e) => {
                const f = e.target.files?.[0];
                setPhotoPreview((old) => {
                  if (old) URL.revokeObjectURL(old);
                  return f && f.type.startsWith("image/") ? URL.createObjectURL(f) : null;
                });
              }}
              className={fileCls}
            />
          </div>
        </Field>
      </div>
      <p className="-mt-2 text-xs text-foreground/60">
        A clear, recent face photo. Your Aadhaar card is only used to verify age and identity and is seen only by our staff.
      </p>

      <label className="flex items-start gap-2 text-sm">
        <input name="consent" type="checkbox" required className="mt-0.5 h-4 w-4 accent-accent" />
        <span>I confirm these details are correct and agree to share the Aadhaar card for verification.</span>
      </label>

      {/* Honeypot: hidden from people, filled in by bots. */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />

      {(fileError || state?.ok === false) && (
        <p role="alert" className="text-sm font-medium text-danger">{fileError || (state?.ok === false && state.error)}</p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-md bg-accent px-6 py-3 text-sm font-bold uppercase tracking-wider text-accent-foreground hover:bg-accent-hover disabled:opacity-60 sm:w-auto"
      >
        {pending ? "Uploading…" : "Register player"}
      </button>
    </form>
  );
}

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-medium text-foreground/70">
        {label}
        {required && <span className="text-danger"> *</span>}
      </span>
      {children}
    </label>
  );
}
