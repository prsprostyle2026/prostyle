"use client";

import { startTransition, useActionState, useState } from "react";
import { shrinkFormImages } from "@/app/components/shrinkImage";
import { IMAGE_TYPES, LIMITS, TEAM_SIZE, TOURNAMENT_KINDS, TOURNAMENT_KIND_LABELS, type TournamentKind } from "@/lib/tournament-options";
import { saveTournament, type TournamentFormState } from "./actions";

const inputCls =
  "w-full rounded-md border border-foreground/15 bg-background px-3 py-2.5 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/30";
const fileCls =
  "block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-accent/15 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-accent-ink hover:file:bg-accent/25";

export type TournamentFormValues = {
  id: string;
  name: string;
  description: string;
  venue: string;
  startsOn: string;
  endsOn: string | null;
  registerBy: string | null;
  entryFee: number;
  upiId: string;
  bannerUrl: string | null;
  upiQrUrl: string | null;
  registrationOpen: boolean;
  published: boolean;
  jerseyEnabled: boolean;
  kind: TournamentKind;
  teamMinPlayers: number;
  teamMaxPlayers: number;
};

// Create a tournament, or edit one when `t` is given.
// `locked`: the tournament has registrations, so it can no longer switch between open and corporate.
export default function TournamentForm({ t, locked = false }: { t?: TournamentFormValues; locked?: boolean }) {
  const [state, dispatch, saving] = useActionState(
    async (prev: TournamentFormState, fd: FormData) => saveTournament(t?.id ?? null, prev, await shrinkFormImages(fd, ["banner", "upiQr"], 2000)),
    undefined,
  );
  const [bannerPreview, setBannerPreview] = useState<string | null>(null);
  const [qrPreview, setQrPreview] = useState<string | null>(null);
  const v = state?.values;
  const str = (key: keyof NonNullable<typeof v>, fallback: string) => v?.[key] ?? fallback;
  const checked = (key: "registrationOpen" | "published" | "jerseyEnabled", fallback: boolean) => (v ? v[key] === "on" : fallback);
  const [kind, setKind] = useState<TournamentKind>(t?.kind ?? "open");
  const corporate = kind === "corporate";

  const preview = (set: typeof setBannerPreview) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    set((old) => {
      if (old) URL.revokeObjectURL(old);
      return f ? URL.createObjectURL(f) : null;
    });
  };

  return (
    <form
      onSubmit={(e) => {
        // Submitted by hand so chosen images stay selected if there's an error.
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => dispatch(fd));
      }}
      className="space-y-5"
    >
      <Field label="Tournament name" required>
        <input name="name" required minLength={3} maxLength={LIMITS.name} defaultValue={str("name", t?.name ?? "")} placeholder="e.g. Prostyle Premier League 2027" className={inputCls} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Starts on" required>
          <input name="startsOn" type="date" required defaultValue={str("startsOn", t?.startsOn ?? "")} className={inputCls} />
        </Field>
        <Field label="Ends on" hint="Leave blank for a one-day event">
          <input name="endsOn" type="date" defaultValue={str("endsOn", t?.endsOn ?? "")} className={inputCls} />
        </Field>
        <Field label="Last day to register" hint="Blank = until the start date">
          <input name="registerBy" type="date" defaultValue={str("registerBy", t?.registerBy ?? "")} className={inputCls} />
        </Field>
      </div>
      <fieldset className="rounded-xl border border-foreground/10 p-4">
        <legend className="px-1 text-sm font-bold">Tournament type</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {TOURNAMENT_KINDS.map((k) => (
            <label key={k} className={`flex items-start gap-2 rounded-lg border p-3 text-sm ${locked ? "opacity-70" : "cursor-pointer"} ${kind === k ? "border-accent bg-accent/10" : "border-foreground/15"}`}>
              <input type="radio" name="kind" value={k} checked={kind === k} disabled={locked && kind !== k} onChange={() => setKind(k)} className="mt-0.5 h-4 w-4 accent-accent" />
              <span>
                <span className="font-semibold">{TOURNAMENT_KIND_LABELS[k]}</span>
                <span className="block text-xs text-foreground/60">
                  {k === "open"
                    ? "Players register one by one for the auction. Fee per player."
                    : "A company registers its whole team in one form: employee ID and company ID card for every player. Fee per team."}
                </span>
              </span>
            </label>
          ))}
        </div>
        {locked && <p className="mt-2 text-xs text-foreground/60">Players have registered, so the type can&apos;t be changed.</p>}
        {corporate && (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Fewest players per team" required>
              <input name="teamMinPlayers" type="number" required min={TEAM_SIZE.min} max={TEAM_SIZE.max} step={1} defaultValue={str("teamMinPlayers", String(t?.teamMinPlayers ?? 11))} className={inputCls} />
            </Field>
            <Field label="Most players per team" required>
              <input name="teamMaxPlayers" type="number" required min={TEAM_SIZE.min} max={TEAM_SIZE.max} step={1} defaultValue={str("teamMaxPlayers", String(t?.teamMaxPlayers ?? 15))} className={inputCls} />
            </Field>
          </div>
        )}
      </fieldset>
      <Field label="Venue">
        <input name="venue" maxLength={LIMITS.venue} defaultValue={str("venue", t?.venue ?? "")} placeholder="Ground name and area" className={inputCls} />
      </Field>
      <Field label="Details" hint="Format, overs, prizes, rules, contact. Shown on the public page.">
        <textarea name="description" rows={6} maxLength={LIMITS.description} defaultValue={str("description", t?.description ?? "")} className={inputCls} />
      </Field>

      <fieldset className="rounded-xl border border-foreground/10 p-4">
        <legend className="px-1 text-sm font-bold">Payment</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={`Entry fee per ${corporate ? "team" : "player"} (₹)`} hint="0 = free">
            <input name="entryFee" type="number" min={0} step="1" inputMode="decimal" defaultValue={str("entryFee", t ? String(t.entryFee) : "")} className={inputCls} />
          </Field>
          <Field label="UPI ID" hint="Shown under the QR code">
            <input name="upiId" maxLength={LIMITS.upiId} defaultValue={str("upiId", t?.upiId ?? "")} placeholder="e.g. prostyle@okaxis" className={inputCls} />
          </Field>
        </div>
        <div className="mt-4">
          <ImageField
            label="UPI QR image"
            name="upiQr"
            current={qrPreview ?? t?.upiQrUrl ?? null}
            onChange={preview(setQrPreview)}
            square
          />
        </div>
      </fieldset>

      <ImageField
        label="Tournament home page image (poster / banner)"
        name="banner"
        current={bannerPreview ?? t?.bannerUrl ?? null}
        onChange={preview(setBannerPreview)}
      />

      <div className="space-y-2 text-sm">
        <label className="flex items-start gap-2">
          <input name="jerseyEnabled" type="checkbox" defaultChecked={checked("jerseyEnabled", t?.jerseyEnabled ?? true)} className="mt-0.5 h-4 w-4 accent-accent" />
          <span>
            Players get a jersey
            <span className="block text-xs text-foreground/60">Ask for jersey size, name and number in the registration form. Untick to hide all jersey questions.</span>
          </span>
        </label>
        <label className="flex items-center gap-2">
          <input name="registrationOpen" type="checkbox" defaultChecked={checked("registrationOpen", t?.registrationOpen ?? true)} className="h-4 w-4 accent-accent" />
          Registrations open
        </label>
        <label className="flex items-center gap-2">
          <input name="published" type="checkbox" defaultChecked={checked("published", t?.published ?? true)} className="h-4 w-4 accent-accent" />
          Enabled (show on the public &quot;Our tournaments&quot; page)
        </label>
      </div>

      {state?.error && <p role="alert" className="text-sm font-medium text-danger">{state.error}</p>}
      <button
        type="submit"
        disabled={saving}
        className="w-full rounded-lg bg-accent px-6 py-3 text-sm font-bold uppercase tracking-wider text-accent-foreground hover:bg-accent-hover disabled:opacity-60 sm:w-auto"
      >
        {saving ? "Saving…" : t ? "Save changes" : "Create tournament"}
      </button>
    </form>
  );
}

function ImageField({ label, name, current, onChange, square }: {
  label: string;
  name: string;
  current: string | null;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  square?: boolean;
}) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-medium text-foreground/70">{label}</p>
      {current && (
        // eslint-disable-next-line @next/next/no-img-element -- uploaded image or local preview
        <img src={current} alt="" className={`rounded-lg border border-foreground/10 bg-white object-contain ${square ? "h-40 w-40 p-1" : "max-h-56 w-full max-w-md"}`} />
      )}
      <input name={name} type="file" accept={IMAGE_TYPES.join(",")} onChange={onChange} className={fileCls} aria-label={label} />
      {current && <p className="text-xs text-foreground/60">Choose a new file only to replace this image.</p>}
    </div>
  );
}

function Field({ label, hint, required, children }: { label: string; hint?: string; required?: boolean; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-medium text-foreground/70">
        {label}
        {required && <span className="text-danger"> *</span>}
        {hint && <span className="font-normal text-foreground/50"> · {hint}</span>}
      </span>
      {children}
    </label>
  );
}
