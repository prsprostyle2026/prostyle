"use client";

import Link from "next/link";
import { startTransition, useActionState, useRef, useState } from "react";
import { shrinkFormImages } from "@/app/components/shrinkImage";
import { rupees } from "@/lib/format";
import {
  AADHAAR_TYPES, BATTING_STYLES, BOWLING_STYLES, IMAGE_TYPES, JERSEY_SIZES, LIMITS, MAX_FILE_BYTES, MAX_TEAM_UPLOAD_BYTES, PAYMENT_PROOF_TYPES,
  PLAYER_ROLES, PROFILE_LIMITS, TEAM_FILE_FIELDS, TEAM_LIMITS, fileSizeLabel, teamField,
} from "@/lib/tournament-options";
import { registerTeam, type TeamRegisterState } from "../actions";

const inputCls =
  "w-full rounded-md border border-foreground/15 bg-background px-3 py-2.5 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/30";
// File pickers on some phones filter by extension, so list both the types and the extensions.
const DOC_ACCEPT = [...AADHAAR_TYPES, ".jpg", ".jpeg", ".png", ".webp", ".pdf"].join(",");
const fileCls =
  "block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-accent/15 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-accent-ink hover:file:bg-accent/25";

// A company registers its whole team for a corporate tournament. The fee is per team.
export default function TeamRegisterForm({
  tournamentId,
  tournamentName,
  entryFee,
  upiId,
  upiQrUrl,
  jerseyEnabled,
  minPlayers,
  maxPlayers,
}: {
  tournamentId: string;
  tournamentName: string;
  entryFee: number;
  upiId: string;
  upiQrUrl: string | null;
  jerseyEnabled: boolean;
  minPlayers: number;
  maxPlayers: number;
}) {
  const [state, dispatch, pending] = useActionState(
    async (prev: TeamRegisterState, fd: FormData) => registerTeam(tournamentId, prev, fd),
    undefined,
  );
  // Each player block has a stable key so its chosen files survive adding or removing others.
  const nextKey = useRef(minPlayers);
  const [rows, setRows] = useState(() => Array.from({ length: minPlayers }, (_, i) => i));
  const [captain, setCaptain] = useState<number | null>(null); // row key
  const [fileError, setFileError] = useState("");
  const [preparing, setPreparing] = useState(false);

  if (state?.ok) {
    return (
      <div role="status" className="rounded-2xl border border-accent/40 bg-background p-6">
        <p className="text-lg font-bold">Team {state.team} is registered!</p>
        <p className="mt-2 text-sm text-foreground/70">
          We&apos;ve received {state.players} players{state.tournament ? ` for ${state.tournament}` : ""}.{" "}
          {entryFee > 0 ? "We'll check the payment and documents and confirm with the contact person by phone or WhatsApp." : "We'll confirm with the contact person by phone or WhatsApp."}
        </p>
      </div>
    );
  }

  const v = state?.ok === false ? state.values : undefined;
  const upiLink = upiId
    ? `upi://pay?${new URLSearchParams({ pa: upiId, pn: "Prostyle Sports Wear", am: entryFee.toFixed(2), cu: "INR", tn: tournamentName.slice(0, 50) })}`
    : null;
  const busy = pending || preparing;

  function checkFile(input: HTMLInputElement | null, allowed: readonly string[], label: string) {
    const f = input?.files?.[0];
    if (!f) return "";
    if (!allowed.includes(f.type)) return `${label} must be ${allowed.includes("application/pdf") ? "a photo or a PDF" : "a photo"}.`;
    if (f.type === "application/pdf" && f.size > MAX_FILE_BYTES) return `${label} is too big (${fileSizeLabel(f.size)}). The limit is ${fileSizeLabel(MAX_FILE_BYTES)}.`;
    return "";
  }

  async function submit(form: HTMLFormElement) {
    const el = (name: string) => form.elements.namedItem(name) as HTMLInputElement | null;
    let err = entryFee > 0 ? checkFile(el("paymentProof"), PAYMENT_PROOF_TYPES, "Payment screenshot") : "";
    for (let i = 0; i < rows.length && !err; i++) {
      const who = `Player ${i + 1}`;
      err =
        checkFile(el(teamField(i, "aadhaar")), AADHAAR_TYPES, `${who}: Aadhaar card`) ||
        checkFile(el(teamField(i, "idCard")), AADHAAR_TYPES, `${who}: company ID card`) ||
        checkFile(el(teamField(i, "photo")), IMAGE_TYPES, `${who}: photo`);
    }
    if (!err && captain === null) err = "Choose the team captain (tick Captain on one player).";
    setFileError(err);
    if (err) return;

    setPreparing(true);
    try {
      const fields = ["paymentProof", ...rows.flatMap((_, i) => TEAM_FILE_FIELDS.map((f) => teamField(i, f)))];
      // Smaller photos than the single-player form: a team sends dozens of files at once.
      const fd = await shrinkFormImages(new FormData(form), fields, 1200);
      let total = 0;
      for (const [, value] of fd.entries()) if (value instanceof File) total += value.size;
      if (total > MAX_TEAM_UPLOAD_BYTES) {
        setFileError(
          `The documents add up to ${fileSizeLabel(total)}, more than the ${fileSizeLabel(MAX_TEAM_UPLOAD_BYTES)} we can take in one go. ` +
            "Use photos of the Aadhaar and ID cards instead of large PDFs.",
        );
        return;
      }
      startTransition(() => dispatch(fd));
    } finally {
      setPreparing(false);
    }
  }

  return (
    <form
      onSubmit={(e) => {
        // Submitted by hand (not <form action>) so the chosen files stay selected if there's an error.
        e.preventDefault();
        void submit(e.currentTarget);
      }}
      className="space-y-5 rounded-2xl border border-foreground/10 bg-background p-5 sm:p-6"
    >
      {entryFee > 0 && (
        <div className="rounded-xl border border-gold/50 bg-gold-soft p-4 text-neutral-900">
          <p className="text-sm font-bold uppercase tracking-wider text-gold-dark">Step 1: Pay the entry fee</p>
          <p className="mt-1 text-2xl font-black">{rupees(entryFee)} <span className="text-sm font-semibold text-neutral-600">per team</span></p>
          <div className="mt-3 flex flex-wrap items-center gap-4">
            {upiQrUrl && (
              // eslint-disable-next-line @next/next/no-img-element -- uploaded QR served from /files
              <img src={upiQrUrl} alt="UPI QR code for payment" className="h-44 w-44 rounded-lg border border-neutral-300 bg-white object-contain p-1" />
            )}
            <div className="space-y-2 text-sm">
              <p>Scan the QR code with any UPI app (GPay, PhonePe, Paytm) and pay {rupees(entryFee)} for the team.</p>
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
              <p className="text-neutral-600">Take a screenshot of the payment; you&apos;ll upload it below. Note the UPI transaction ID (UTR) too if you can.</p>
            </div>
          </div>
        </div>
      )}

      <fieldset>
        <legend className="mb-3 text-sm font-bold uppercase tracking-wider text-accent-ink">{entryFee > 0 ? "Step 2: " : ""}Team details</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Company name" required>
            <input name="companyName" required minLength={2} maxLength={TEAM_LIMITS.companyName} autoComplete="organization" defaultValue={v?.companyName} className={inputCls} />
          </Field>
          <Field label="Team name" required>
            <input name="teamName" required minLength={2} maxLength={TEAM_LIMITS.teamName} placeholder="e.g. Infra Strikers" defaultValue={v?.teamName} className={inputCls} />
          </Field>
          <Field label="Contact person" required>
            <input name="contactName" required minLength={2} maxLength={TEAM_LIMITS.contactName} autoComplete="name" defaultValue={v?.contactName} className={inputCls} />
          </Field>
          <Field label="Contact mobile number" required>
            <input name="contactPhone" type="tel" required inputMode="tel" maxLength={20} autoComplete="tel" placeholder="10-digit mobile" defaultValue={v?.contactPhone} className={inputCls} />
          </Field>
          <Field label="Contact email">
            <input name="contactEmail" type="email" maxLength={LIMITS.email} autoComplete="email" defaultValue={v?.contactEmail} className={inputCls} />
          </Field>
          {entryFee > 0 && (
            <Field label="UPI transaction ID (UTR)">
              <input name="paymentRef" minLength={6} maxLength={LIMITS.paymentRef} autoComplete="off" placeholder="e.g. 412345678901" defaultValue={v?.paymentRef} className={inputCls} />
            </Field>
          )}
          {entryFee > 0 && (
            <div className="sm:col-span-2">
              <Field label="Payment screenshot" required>
                <input name="paymentProof" type="file" required accept={DOC_ACCEPT} className={fileCls} />
              </Field>
              <p className="mt-1 text-xs text-foreground/60">
                The success screen from GPay, PhonePe, Paytm or your bank app showing {rupees(entryFee)} paid. Photo or PDF.
              </p>
            </div>
          )}
        </div>
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="text-sm font-bold uppercase tracking-wider text-accent-ink">
          {entryFee > 0 ? "Step 3: " : ""}Players ({rows.length})
        </legend>
        <p className="text-xs text-foreground/60">
          {minPlayers === maxPlayers ? `Add exactly ${minPlayers} players.` : `Add ${minPlayers} to ${maxPlayers} players.`} Every player needs their Aadhaar
          card, company ID card and a face photo (photo or PDF, up to {fileSizeLabel(MAX_FILE_BYTES)} each).
          {jerseyEnabled && (
            <>
              {" "}
              <Link href="/size-guide" target="_blank" className="font-semibold text-accent-ink hover:underline">Size chart</Link> for jersey sizes.
            </>
          )}
        </p>
        <input type="hidden" name="players" value={rows.length} />
        <input type="hidden" name="captain" value={captain === null ? "" : rows.indexOf(captain)} />
        <ol className="space-y-3">
          {rows.map((key, i) => (
            <PlayerBlock
              key={key}
              i={i}
              v={v}
              jerseyEnabled={jerseyEnabled}
              isCaptain={captain === key}
              onCaptain={() => setCaptain(key)}
              onRemove={
                rows.length > minPlayers
                  ? () => {
                      setRows((r) => r.filter((k) => k !== key));
                      if (captain === key) setCaptain(null);
                    }
                  : undefined
              }
            />
          ))}
        </ol>
        {rows.length < maxPlayers && (
          <button
            type="button"
            onClick={() => setRows((r) => [...r, nextKey.current++])}
            className="w-full rounded-lg border-2 border-dashed border-foreground/20 px-4 py-3 text-sm font-bold text-accent-ink hover:border-accent hover:bg-accent/5"
          >
            + Add player {rows.length + 1}
          </button>
        )}
      </fieldset>

      <label className="flex items-start gap-2 text-sm">
        <input name="consent" type="checkbox" required className="mt-0.5 h-4 w-4 accent-accent" />
        <span>
          I confirm these details are correct, every player is an employee of this company, and I agree to share their Aadhaar and company ID
          cards for verification. Documents are seen only by our staff.
        </span>
      </label>

      {/* Honeypot: hidden from people, filled in by bots. */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />

      {(fileError || state?.ok === false) && (
        <p role="alert" className="text-sm font-medium text-danger">{fileError || (state?.ok === false && state.error)}</p>
      )}

      <button
        type="submit"
        disabled={busy}
        className="w-full rounded-md bg-accent px-6 py-3 text-sm font-bold uppercase tracking-wider text-accent-foreground hover:bg-accent-hover disabled:opacity-60 sm:w-auto"
      >
        {preparing ? "Preparing photos…" : pending ? "Uploading team…" : "Register team"}
      </button>
      {pending && <p className="text-xs text-foreground/60">Uploading every player&apos;s documents can take a minute. Please keep this page open.</p>}
    </form>
  );
}

function PlayerBlock({ i, v, jerseyEnabled, isCaptain, onCaptain, onRemove }: {
  i: number;
  v: Record<string, string> | undefined;
  jerseyEnabled: boolean;
  isCaptain: boolean;
  onCaptain: () => void;
  onRemove?: () => void;
}) {
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const name = (k: string) => teamField(i, k);
  const val = (k: string) => v?.[teamField(i, k)];
  return (
    <li className={`rounded-xl border p-4 ${isCaptain ? "border-accent bg-accent/5" : "border-foreground/10"}`}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="font-bold">Player {i + 1}</p>
        <div className="flex items-center gap-3">
          <label className="flex cursor-pointer items-center gap-1.5 text-sm font-semibold">
            <input type="radio" name="captainPick" checked={isCaptain} onChange={onCaptain} className="h-4 w-4 accent-accent" />
            Captain
          </label>
          {onRemove && (
            <button type="button" onClick={onRemove} className="text-sm font-semibold text-danger hover:underline">
              Remove
            </button>
          )}
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Player name" required>
          <input name={name("name")} required minLength={2} maxLength={LIMITS.playerName} defaultValue={val("name")} className={inputCls} />
        </Field>
        <Field label="Mobile number" required>
          <input name={name("phone")} type="tel" required inputMode="tel" maxLength={20} placeholder="10-digit mobile" defaultValue={val("phone")} className={inputCls} />
        </Field>
        <Field label="Employee ID" required>
          <input name={name("employeeId")} required maxLength={TEAM_LIMITS.employeeId} defaultValue={val("employeeId")} className={inputCls} />
        </Field>
        <Field label="Player type" required>
          <select name={name("role")} required defaultValue={val("role") ?? ""} className={inputCls}>
            <option value="" disabled>Choose…</option>
            {PLAYER_ROLES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </Field>
        <Field label="Batting style" required>
          <select name={name("batting")} required defaultValue={val("batting") ?? ""} className={inputCls}>
            <option value="" disabled>Choose…</option>
            {BATTING_STYLES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </Field>
        <Field label="Bowling style" required>
          <select name={name("bowling")} required defaultValue={val("bowling") ?? ""} className={inputCls}>
            <option value="" disabled>Choose…</option>
            {BOWLING_STYLES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </Field>
        {jerseyEnabled && (
          <>
            <Field label="Jersey size" required>
              <select name={name("jerseySize")} required defaultValue={val("jerseySize") ?? ""} className={inputCls}>
                <option value="" disabled>Choose…</option>
                {JERSEY_SIZES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </Field>
            <div className="grid grid-cols-[1fr_6rem] gap-3">
              <Field label="Name on jersey">
                <input name={name("jerseyName")} maxLength={PROFILE_LIMITS.jerseyName} placeholder="e.g. RAHUL" defaultValue={val("jerseyName")} className={`${inputCls} uppercase`} />
              </Field>
              <Field label="Number">
                <input name={name("jerseyNumber")} inputMode="numeric" pattern="\d{1,3}" maxLength={3} placeholder="18" defaultValue={val("jerseyNumber")} className={inputCls} />
              </Field>
            </div>
          </>
        )}
        <Field label="Aadhaar card" required>
          <input name={name("aadhaar")} type="file" required accept={DOC_ACCEPT} className={fileCls} />
        </Field>
        <Field label="Company ID card" required>
          <input name={name("idCard")} type="file" required accept={DOC_ACCEPT} className={fileCls} />
        </Field>
        <Field label="Player photo" required>
          <div className="flex items-center gap-3">
            {photoPreview && (
              // eslint-disable-next-line @next/next/no-img-element -- local preview of the chosen file
              <img src={photoPreview} alt="" className="h-12 w-12 shrink-0 rounded-full object-cover ring-2 ring-accent/40" />
            )}
            <input
              name={name("photo")}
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
    </li>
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
