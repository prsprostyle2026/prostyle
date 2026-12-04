"use client";

import Link from "next/link";
import { startTransition, useActionState, useState } from "react";
import { shrinkFormImages } from "@/app/components/shrinkImage";
import {
  AADHAAR_TYPES, BATTING_STYLES, BOWLING_STYLES, IMAGE_TYPES, JERSEY_SIZES, LIMITS, MAX_FILE_BYTES, PAYMENT_PROOF_TYPES, PLAYER_ROLES, PROFILE_LIMITS,
  fileSizeLabel,
} from "@/lib/tournament-options";
import { registerPlayer, type RegisterState } from "../actions";
import { Step } from "../ui";
import { Field, PaymentPanel, SubmitBar, SuccessCard, fileCls, inputCls } from "./FormParts";

// File pickers on some phones filter by extension, so list both the types and the extensions.
const DOC_ACCEPT = [...AADHAAR_TYPES, ".jpg", ".jpeg", ".png", ".webp", ".pdf"].join(",");
const PROOF_ACCEPT = [...PAYMENT_PROOF_TYPES, ".jpg", ".jpeg", ".png", ".webp", ".pdf"].join(",");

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
      <SuccessCard title={`You're registered${state.name ? `, ${state.name}` : ""}!`}>
        {state.regNo && (
          <span className="mb-3 block">
            Your registration number is{" "}
            <span className="inline-block rounded-lg bg-foreground px-3 py-1 text-lg font-black tabular-nums text-background">#{state.regNo}</span>
            <span className="mt-1 block text-xs">Keep it handy: it&apos;s how you&apos;re called at the player auction.</span>
          </span>
        )}
        We&apos;ve received your registration{state.tournament ? ` for ${state.tournament}` : ""}.{" "}
        {entryFee > 0 ? "We'll check your payment and confirm by phone or WhatsApp." : "We'll confirm by phone or WhatsApp."}
      </SuccessCard>
    );
  }

  const v = state?.ok === false ? state.values : undefined;
  const paid = entryFee > 0;
  let n = 0;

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
          (paid ? checkFile(form.elements.namedItem("paymentProof") as HTMLInputElement, PAYMENT_PROOF_TYPES, "Payment screenshot") : "");
        setFileError(err);
        if (err) return;
        const fd = new FormData(form);
        startTransition(() => dispatch(fd));
      }}
      className="space-y-4"
    >
      {paid && (
        <Step n={++n} title="Pay the entry fee" tone="gold">
          <PaymentPanel entryFee={entryFee} unit="player" upiId={upiId} upiQrUrl={upiQrUrl} tournamentName={tournamentName} />
        </Step>
      )}

      <Step n={++n} title="Player details" hint={paid ? "And proof of the payment you just made." : undefined}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Player name" required>
            <input name="playerName" required minLength={2} maxLength={LIMITS.playerName} autoComplete="name" defaultValue={v?.playerName} className={inputCls} />
          </Field>
          <Field label="Mobile number" required>
            <input name="phone" type="tel" required inputMode="tel" maxLength={20} autoComplete="tel" placeholder="10-digit mobile" defaultValue={v?.phone} className={inputCls} />
          </Field>
          <Field label="Email" hint="Optional">
            <input name="email" type="email" maxLength={LIMITS.email} autoComplete="email" defaultValue={v?.email} className={inputCls} />
          </Field>
          {paid && (
            <Field label="UPI transaction ID (UTR)" hint="Optional">
              <input name="paymentRef" minLength={6} maxLength={LIMITS.paymentRef} autoComplete="off" placeholder="e.g. 412345678901" defaultValue={v?.paymentRef} className={inputCls} />
            </Field>
          )}
          {paid && (
            <div className="sm:col-span-2">
              <Field label="Payment screenshot" required>
                <input name="paymentProof" type="file" required accept={PROOF_ACCEPT} className={fileCls} />
              </Field>
              <p className="mt-1.5 text-xs text-foreground/60">The success screen from your UPI or bank app. Photo or PDF.</p>
            </div>
          )}
        </div>
      </Step>

      <Step n={++n} title="Cricket profile" hint="Team owners see this at the player auction.">
        <div className="space-y-4">
          <div>
            <p className="mb-1.5 text-xs font-semibold text-foreground/75">
              Player type<span className="text-danger"> *</span>
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {PLAYER_ROLES.map((r) => (
                <label key={r} className="cursor-pointer">
                  <input type="radio" name="playerRole" value={r} required defaultChecked={v?.playerRole === r} className="peer sr-only" />
                  <span className="flex h-full items-center justify-center rounded-lg border border-foreground/15 px-2 py-3 text-center text-sm font-semibold shadow-sm transition hover:border-accent/60 peer-checked:border-accent peer-checked:bg-accent/15 peer-checked:text-accent-ink peer-checked:ring-1 peer-checked:ring-accent peer-focus-visible:ring-2 peer-focus-visible:ring-accent/40">
                    {r}
                  </span>
                </label>
              ))}
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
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
            <Field label="City / area" required>
              <input name="city" required maxLength={PROFILE_LIMITS.city} placeholder="e.g. Banashankari, Bengaluru" defaultValue={v?.city} className={inputCls} />
            </Field>
            <Field label="Current / previous team" hint="Optional">
              <input name="previousTeam" maxLength={PROFILE_LIMITS.previousTeam} placeholder="Club, company or college team" defaultValue={v?.previousTeam} className={inputCls} />
            </Field>
          </div>
          <Field label="Achievements / highlights" hint="Optional">
            <textarea
              name="achievements"
              rows={3}
              maxLength={PROFILE_LIMITS.achievements}
              placeholder="Best scores, wickets, tournaments played, awards…"
              defaultValue={v?.achievements}
              className={inputCls}
            />
          </Field>
        </div>
      </Step>

      {jerseyEnabled && (
        <Step
          n={++n}
          title="Jersey"
          hint={
            <>
              Not sure of the size? See the{" "}
              <Link href="/size-guide" target="_blank" className="font-semibold text-accent-ink hover:underline">size chart</Link>.
            </>
          }
        >
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Jersey size" required>
              <select name="jerseySize" required defaultValue={v?.jerseySize ?? ""} className={inputCls}>
                <option value="" disabled>Choose…</option>
                {JERSEY_SIZES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </Field>
            <Field label="Name on jersey" hint="Optional">
              <input name="jerseyName" maxLength={PROFILE_LIMITS.jerseyName} placeholder="e.g. RAHUL" defaultValue={v?.jerseyName} className={`${inputCls} uppercase`} />
            </Field>
            <Field label="Preferred number" hint="Optional">
              <input name="jerseyNumber" inputMode="numeric" pattern="\d{1,3}" maxLength={3} placeholder="e.g. 18" defaultValue={v?.jerseyNumber} className={inputCls} />
            </Field>
          </div>
        </Step>
      )}

      <Step n={++n} title="Documents" hint={`Photo or PDF, up to ${fileSizeLabel(MAX_FILE_BYTES)}. Used only to verify identity.`}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Aadhaar card" required>
            <input name="aadhaar" type="file" required accept={DOC_ACCEPT} className={fileCls} />
          </Field>
          <Field label="Player photo" required hint="Clear, recent face photo">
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
      </Step>

      {/* Honeypot: hidden from people, filled in by bots. */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />

      <SubmitBar
        consent="I confirm these details are correct and agree to share the Aadhaar card for verification."
        error={fileError || (state?.ok === false && state.error)}
        busy={pending}
        label="Register player"
        busyLabel="Uploading…"
      />
    </form>
  );
}
