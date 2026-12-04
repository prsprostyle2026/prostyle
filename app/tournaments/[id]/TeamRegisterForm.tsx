"use client";

import Link from "next/link";
import { startTransition, useActionState, useRef, useState } from "react";
import { shrinkFormImages } from "@/app/components/shrinkImage";
import {
  AADHAAR_TYPES, BATTING_STYLES, BOWLING_STYLES, IMAGE_TYPES, JERSEY_SIZES, LIMITS, MAX_FILE_BYTES, MAX_TEAM_UPLOAD_BYTES, PAYMENT_PROOF_TYPES,
  PLAYER_ROLES, PROFILE_LIMITS, TEAM_FILE_FIELDS, TEAM_LIMITS, fileSizeLabel, teamField,
} from "@/lib/tournament-options";
import { registerTeam, type TeamRegisterState } from "../actions";
import { Icon, Step } from "../ui";
import { Field, PaymentPanel, SubmitBar, SuccessCard, fileCls, inputCls } from "./FormParts";

// File pickers on some phones filter by extension, so list both the types and the extensions.
const DOC_ACCEPT = [...AADHAAR_TYPES, ".jpg", ".jpeg", ".png", ".webp", ".pdf"].join(",");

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
      <SuccessCard title={`Team ${state.team} is registered!`}>
        We&apos;ve received {state.players} players{state.tournament ? ` for ${state.tournament}` : ""}.{" "}
        {entryFee > 0
          ? "We'll check the payment and documents and confirm with the contact person by phone or WhatsApp."
          : "We'll confirm with the contact person by phone or WhatsApp."}
      </SuccessCard>
    );
  }

  const v = state?.ok === false ? state.values : undefined;
  const paid = entryFee > 0;
  const busy = pending || preparing;
  let n = 0;

  function checkFile(input: HTMLInputElement | null, allowed: readonly string[], label: string) {
    const f = input?.files?.[0];
    if (!f) return "";
    if (!allowed.includes(f.type)) return `${label} must be ${allowed.includes("application/pdf") ? "a photo or a PDF" : "a photo"}.`;
    if (f.type === "application/pdf" && f.size > MAX_FILE_BYTES) return `${label} is too big (${fileSizeLabel(f.size)}). The limit is ${fileSizeLabel(MAX_FILE_BYTES)}.`;
    return "";
  }

  async function submit(form: HTMLFormElement) {
    const el = (name: string) => form.elements.namedItem(name) as HTMLInputElement | null;
    let err = paid ? checkFile(el("paymentProof"), PAYMENT_PROOF_TYPES, "Payment screenshot") : "";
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
      className="space-y-4"
    >
      {paid && (
        <Step n={++n} title="Pay the team entry fee" tone="gold">
          <PaymentPanel entryFee={entryFee} unit="team" upiId={upiId} upiQrUrl={upiQrUrl} tournamentName={tournamentName} />
        </Step>
      )}

      <Step n={++n} title="Team details" hint={paid ? "And proof of the payment you just made." : "Who we contact about this team."}>
        <div className="grid gap-4 sm:grid-cols-2">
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
          <Field label="Contact email" hint="Optional">
            <input name="contactEmail" type="email" maxLength={LIMITS.email} autoComplete="email" defaultValue={v?.contactEmail} className={inputCls} />
          </Field>
          {paid && (
            <Field label="UPI transaction ID (UTR)" hint="Optional">
              <input name="paymentRef" minLength={6} maxLength={LIMITS.paymentRef} autoComplete="off" placeholder="e.g. 412345678901" defaultValue={v?.paymentRef} className={inputCls} />
            </Field>
          )}
          {paid && (
            <div className="sm:col-span-2">
              <Field label="Payment screenshot" required>
                <input name="paymentProof" type="file" required accept={DOC_ACCEPT} className={fileCls} />
              </Field>
              <p className="mt-1.5 text-xs text-foreground/60">The success screen from your UPI or bank app. Photo or PDF.</p>
            </div>
          )}
        </div>
      </Step>

      <Step
        n={++n}
        title={`Players (${rows.length})`}
        hint={
          <>
            {minPlayers === maxPlayers ? `Exactly ${minPlayers} players.` : `${minPlayers} to ${maxPlayers} players.`} Each needs an Aadhaar card, company ID card and
            face photo (photo or PDF, up to {fileSizeLabel(MAX_FILE_BYTES)} each).
            {jerseyEnabled && (
              <>
                {" "}
                <Link href="/size-guide" target="_blank" className="font-semibold text-accent-ink hover:underline">Size chart</Link>.
              </>
            )}
          </>
        }
      >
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
            className="mt-3 w-full rounded-xl border-2 border-dashed border-foreground/20 px-4 py-3 text-sm font-bold text-accent-ink transition hover:border-accent hover:bg-accent/5"
          >
            + Add player {rows.length + 1}
          </button>
        )}
      </Step>

      {/* Honeypot: hidden from people, filled in by bots. */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />

      <SubmitBar
        consent="I confirm these details are correct, every player is an employee of this company, and I agree to share their Aadhaar and company ID cards for verification."
        error={fileError || (state?.ok === false && state.error)}
        busy={busy}
        label="Register team"
        busyLabel={preparing ? "Preparing photos…" : "Uploading team…"}
        note={pending && <p className="text-center text-xs text-foreground/60">Uploading every player&apos;s documents can take a minute. Please keep this page open.</p>}
      />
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
    <li className={`rounded-xl border p-4 transition ${isCaptain ? "border-accent bg-accent/5 ring-1 ring-accent" : "border-foreground/10 bg-foreground/[0.015]"}`}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 font-bold">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-foreground/10 text-xs">{i + 1}</span>
          Player {i + 1}
          {isCaptain && <span className="rounded-full bg-accent px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-accent-foreground">Captain</span>}
        </p>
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
      </div>
      <div className="mt-4 grid gap-3 border-t border-foreground/10 pt-4 sm:grid-cols-3">
        <Field label="Aadhaar card" required>
          <input name={name("aadhaar")} type="file" required accept={DOC_ACCEPT} className={fileCls} />
        </Field>
        <Field label="Company ID card" required>
          <input name={name("idCard")} type="file" required accept={DOC_ACCEPT} className={fileCls} />
        </Field>
        <Field label="Player photo" required>
          <div className="flex items-center gap-2">
            {photoPreview ? (
              // eslint-disable-next-line @next/next/no-img-element -- local preview of the chosen file
              <img src={photoPreview} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover ring-2 ring-accent/40" />
            ) : (
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-foreground/5 text-foreground/40">
                <Icon name="users" className="h-5 w-5" />
              </span>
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
