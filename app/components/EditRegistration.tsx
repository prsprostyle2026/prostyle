"use client";

import { startTransition, useActionState, useState, type ReactNode } from "react";
import { updateRegistration, updateTeam, type EditState } from "@/app/manage/tournaments/edit-actions";
import { Field, fileCls, inputCls } from "@/app/tournaments/[id]/FormParts";
import {
  AADHAAR_TYPES, BATTING_STYLES, BOWLING_STYLES, IMAGE_TYPES, JERSEY_SIZES, LIMITS, MAX_FILE_BYTES, PLAYER_ROLES, PROFILE_LIMITS, TEAM_LIMITS,
  fileSizeLabel,
} from "@/lib/tournament-options";
import type { Registration, Team } from "@/lib/tournaments";
import { shrinkFormImages } from "./shrinkImage";

const DOC_ACCEPT = [...AADHAAR_TYPES, ".jpg", ".jpeg", ".png", ".webp", ".pdf"].join(",");
const FILE_FIELDS = ["photo", "aadhaar", "paymentProof", "idCard"];
const KEEP = "Leave empty to keep the current one";

// Corrects a player's details and documents. Staff and tournament logins only.
export function EditRegistration({ r, paid, jersey }: { r: Registration; paid: boolean; jersey: boolean }) {
  const inTeam = !!r.teamId;
  const showPayment = !inTeam && (paid || !!r.paymentRef || !!r.paymentProofUrl);
  return (
    <Editor label="Edit details" action={updateRegistration.bind(null, r.id)}>
      <Field label="Player name" required>
        <input name="playerName" required minLength={2} maxLength={LIMITS.playerName} defaultValue={r.playerName} className={inputCls} />
      </Field>
      <Field label="Mobile number" required={!!r.phone}>
        <input name="phone" type="tel" required={!!r.phone} maxLength={20} defaultValue={r.phone} className={inputCls} />
      </Field>
      {inTeam ? (
        <Field label="Employee ID" required={!!r.employeeId}>
          <input name="employeeId" required={!!r.employeeId} maxLength={TEAM_LIMITS.employeeId} defaultValue={r.employeeId} className={inputCls} />
        </Field>
      ) : (
        <>
          <Field label="Email" hint="Optional">
            <input name="email" type="email" maxLength={LIMITS.email} defaultValue={r.email} className={inputCls} />
          </Field>
          <Field label="City / area" required={!!r.city}>
            <input name="city" required={!!r.city} maxLength={PROFILE_LIMITS.city} defaultValue={r.city} className={inputCls} />
          </Field>
        </>
      )}
      <Choice label="Player type" name="playerRole" value={r.playerRole} options={PLAYER_ROLES} />
      <Choice label="Batting style" name="battingStyle" value={r.battingStyle} options={BATTING_STYLES} />
      <Choice label="Bowling style" name="bowlingStyle" value={r.bowlingStyle} options={BOWLING_STYLES} />
      {!inTeam && (
        <>
          <Field label="Current / previous team" hint="Optional">
            <input name="previousTeam" maxLength={PROFILE_LIMITS.previousTeam} defaultValue={r.previousTeam} className={inputCls} />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Achievements / highlights" hint="Optional">
              <textarea name="achievements" rows={3} maxLength={PROFILE_LIMITS.achievements} defaultValue={r.achievements} className={inputCls} />
            </Field>
          </div>
        </>
      )}
      {(jersey || r.jerseySize) && (
        <>
          <Choice label="Jersey size" name="jerseySize" value={r.jerseySize} options={JERSEY_SIZES} />
          <Field label="Name on jersey" hint="Optional">
            <input name="jerseyName" maxLength={PROFILE_LIMITS.jerseyName} defaultValue={r.jerseyName} className={`${inputCls} uppercase`} />
          </Field>
          <Field label="Jersey number" hint="Optional">
            <input name="jerseyNumber" maxLength={PROFILE_LIMITS.jerseyNumber} defaultValue={r.jerseyNumber} className={inputCls} />
          </Field>
        </>
      )}
      {showPayment && (
        <Field label="UPI transaction ID (UTR)" hint="Optional">
          <input name="paymentRef" minLength={6} maxLength={LIMITS.paymentRef} autoComplete="off" defaultValue={r.paymentRef} className={inputCls} />
        </Field>
      )}
      {inTeam && !r.isCaptain && (
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input name="isCaptain" type="checkbox" className="h-4 w-4 accent-accent" /> Make this player the team captain
        </label>
      )}
      <p className="text-xs text-foreground/60 sm:col-span-2">
        Documents: choose a file only to replace the current one. The old file is then deleted.
      </p>
      <Field label="New player photo" hint={KEEP}>
        <input name="photo" type="file" accept={IMAGE_TYPES.join(",")} className={fileCls} />
      </Field>
      <Field label="New Aadhaar card" hint={KEEP}>
        <input name="aadhaar" type="file" accept={DOC_ACCEPT} className={fileCls} />
      </Field>
      {inTeam && (
        <Field label="New company ID card" hint={KEEP}>
          <input name="idCard" type="file" accept={DOC_ACCEPT} className={fileCls} />
        </Field>
      )}
      {showPayment && <PaymentProof />}
    </Editor>
  );
}

// Corrects a corporate team's company, contact person and payment.
export function EditTeam({ team, paid }: { team: Team; paid: boolean }) {
  const showPayment = paid || !!team.paymentRef || !!team.paymentProofUrl;
  return (
    <Editor label="Edit team details" action={updateTeam.bind(null, team.id)}>
      <Field label="Company name" required>
        <input name="companyName" required minLength={2} maxLength={TEAM_LIMITS.companyName} defaultValue={team.companyName} className={inputCls} />
      </Field>
      <Field label="Team name" required>
        <input name="teamName" required minLength={2} maxLength={TEAM_LIMITS.teamName} defaultValue={team.teamName} className={inputCls} />
      </Field>
      <Field label="Contact person" required>
        <input name="contactName" required minLength={2} maxLength={TEAM_LIMITS.contactName} defaultValue={team.contactName} className={inputCls} />
      </Field>
      <Field label="Contact mobile" required>
        <input name="contactPhone" type="tel" required maxLength={20} defaultValue={team.contactPhone} className={inputCls} />
      </Field>
      <Field label="Contact email" hint="Optional">
        <input name="contactEmail" type="email" maxLength={LIMITS.email} defaultValue={team.contactEmail} className={inputCls} />
      </Field>
      {showPayment && (
        <>
          <Field label="UPI transaction ID (UTR)" hint="Optional">
            <input name="paymentRef" minLength={6} maxLength={LIMITS.paymentRef} autoComplete="off" defaultValue={team.paymentRef} className={inputCls} />
          </Field>
          <PaymentProof />
        </>
      )}
    </Editor>
  );
}

function PaymentProof() {
  return (
    <Field label="New payment screenshot" hint={KEEP}>
      <input name="paymentProof" type="file" accept={DOC_ACCEPT} className={fileCls} />
    </Field>
  );
}

// Older registrations may have no value: then it can stay empty.
function Choice({ label, name, value, options }: { label: string; name: string; value: string; options: readonly string[] }) {
  return (
    <Field label={label} required={!!value}>
      <select name={name} defaultValue={value} className={inputCls}>
        {!value && <option value="">Not given</option>}
        {value && !options.includes(value) && <option>{value}</option>}
        {options.map((o) => <option key={o}>{o}</option>)}
      </select>
    </Field>
  );
}

// The button, and the form it opens. The fields are only rendered while open, so they start from what's stored.
function Editor({ label, action, children }: { label: string; action: (prev: EditState, fd: FormData) => Promise<EditState>; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [fileError, setFileError] = useState("");
  const [state, dispatch, saving] = useActionState(async (prev: EditState, fd: FormData | null): Promise<EditState> => {
    if (!fd) return undefined; // opened again: clear the last message
    try {
      const result = await action(prev, await shrinkFormImages(fd, FILE_FIELDS));
      if (result?.saved) startTransition(() => setOpen(false));
      return result;
    } catch {
      return { error: "Could not save. Check the connection and try again." };
    }
  }, undefined);

  if (!open) {
    return (
      <div className="mt-3 flex items-center gap-3">
        <button
          type="button"
          onClick={() => {
            setFileError("");
            startTransition(() => dispatch(null));
            setOpen(true);
          }}
          className="rounded-md border border-foreground/15 px-3 py-1.5 text-sm font-semibold hover:bg-foreground/5"
        >
          {label}
        </button>
        {state?.saved && <span role="status" className="text-xs font-semibold text-green-700 dark:text-green-400">Details saved.</span>}
      </div>
    );
  }
  const error = fileError || state?.error;
  return (
    <form
      onSubmit={(e) => {
        // Submitted by hand (not <form action>) so what was typed stays if there's an error.
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        // Photos are shrunk before upload; a PDF can't be.
        const big = FILE_FIELDS.map((f) => fd.get(f)).find((f): f is File => f instanceof File && f.type === "application/pdf" && f.size > MAX_FILE_BYTES);
        setFileError(big ? `${big.name} is too big (${fileSizeLabel(big.size)}). The limit is ${fileSizeLabel(MAX_FILE_BYTES)}.` : "");
        if (!big) startTransition(() => dispatch(fd));
      }}
      className="mt-3 rounded-lg border border-foreground/10 bg-foreground/[0.02] p-4"
    >
      <p className="mb-3 text-sm font-bold">{label}</p>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
      {error && <p role="alert" className="mt-3 text-sm font-medium text-danger">{error}</p>}
      <div className="mt-4 flex gap-2">
        <button type="submit" disabled={saving} className="rounded-md bg-accent px-4 py-2 text-sm font-bold text-accent-foreground hover:bg-accent-hover disabled:opacity-60">
          {saving ? "Saving…" : "Save details"}
        </button>
        <button type="button" disabled={saving} onClick={() => setOpen(false)} className="rounded-md border border-foreground/15 px-4 py-2 text-sm font-semibold hover:bg-foreground/5 disabled:opacity-60">
          Cancel
        </button>
      </div>
    </form>
  );
}
