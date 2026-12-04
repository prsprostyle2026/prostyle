"use client";

import { startTransition, useActionState, useState } from "react";
import { shrinkFormImages } from "@/app/components/shrinkImage";
import {
  IMAGE_TYPES, LIMITS, START_WEEKS, TEAM_SIZE, TOURNAMENT_KINDS, TOURNAMENT_KIND_LABELS, type TournamentKind, weekLabel, weekOfMonth,
} from "@/lib/tournament-options";
import { saveTournament, type TournamentFormState } from "./actions";

const inputCls =
  "w-full rounded-lg border border-foreground/15 bg-background px-3 py-2.5 text-sm shadow-sm outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/30 disabled:bg-foreground/5 disabled:text-foreground/50";
const fileCls =
  "block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-accent/15 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-accent-ink hover:file:bg-accent/25";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// "2026-12" for this month and the next 17, plus `keep` if it's an earlier month being edited.
function monthOptions(keep?: string) {
  const now = new Date();
  const list: string[] = [];
  for (let i = 0; i < 18; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
    list.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  }
  if (keep && !list.includes(keep)) list.unshift(keep);
  return list;
}
const monthName = (ym: string) => {
  const [y, m] = ym.split("-").map(Number);
  return `${MONTHS[m - 1]} ${y}`;
};
// "8–14 Jan"
const weekDays = (ym: string, w: number) => {
  const m = Number(ym.split("-")[1]);
  return `${(w - 1) * 7 + 1}–${(w - 1) * 7 + 7} ${SHORT[m - 1]}`;
};

export type TournamentFormValues = {
  id: string;
  name: string;
  description: string;
  venue: string;
  startsOn: string | null;
  startMonth: string;
  startWeek: number;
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

  // When: month and week are always chosen; an exact date, if entered, decides them.
  const [months] = useState(() => monthOptions(t?.startMonth));
  const [exact, setExact] = useState(t?.startsOn ?? "");
  const [month, setMonth] = useState(t?.startMonth ?? months[0]);
  const [week, setWeek] = useState(t?.startWeek ?? 1);
  const shownMonth = exact ? exact.slice(0, 7) : month;
  const shownWeek = exact ? weekOfMonth(Number(exact.slice(8, 10))) : week;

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
      <Section n={1} title="Tournament" hint="What players see first.">
        <Field label="Tournament name" required>
          <input name="name" required minLength={3} maxLength={LIMITS.name} defaultValue={str("name", t?.name ?? "")} placeholder="e.g. Prostyle Premier League 2027" className={inputCls} />
        </Field>
        <div>
          <p className="mb-1.5 text-xs font-semibold text-foreground/70">Format</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {TOURNAMENT_KINDS.map((k) => (
              <label
                key={k}
                className={`flex items-start gap-3 rounded-xl border p-3.5 text-sm transition ${locked ? "opacity-70" : "cursor-pointer hover:border-accent/60"} ${
                  kind === k ? "border-accent bg-accent/10 ring-1 ring-accent" : "border-foreground/15"
                }`}
              >
                <input type="radio" name="kind" value={k} checked={kind === k} disabled={locked && kind !== k} onChange={() => setKind(k)} className="mt-0.5 h-4 w-4 accent-accent" />
                <span>
                  <span className="font-semibold">{TOURNAMENT_KIND_LABELS[k]}</span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-foreground/60">
                    {k === "open"
                      ? "Players register one by one and are picked at the player auction. Fee per player."
                      : "A company registers its whole team in one form, with employee ID and company ID card for every player. Fee per team."}
                  </span>
                </span>
              </label>
            ))}
          </div>
          {locked && <p className="mt-2 text-xs text-foreground/60">Players have registered, so the format can&apos;t be changed.</p>}
        </div>
        {corporate && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Fewest players per team" required>
              <input name="teamMinPlayers" type="number" required min={TEAM_SIZE.min} max={TEAM_SIZE.max} step={1} defaultValue={str("teamMinPlayers", String(t?.teamMinPlayers ?? 11))} className={inputCls} />
            </Field>
            <Field label="Most players per team" required>
              <input name="teamMaxPlayers" type="number" required min={TEAM_SIZE.min} max={TEAM_SIZE.max} step={1} defaultValue={str("teamMaxPlayers", String(t?.teamMaxPlayers ?? 15))} className={inputCls} />
            </Field>
          </div>
        )}
      </Section>

      <Section n={2} title="Schedule" hint="Pick the week now; add the exact date once it's fixed.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Starts in" required>
            <select name="startMonth" value={shownMonth} disabled={!!exact} onChange={(e) => setMonth(e.target.value)} className={inputCls}>
              {(months.includes(shownMonth) ? months : [shownMonth, ...months]).map((m, i) => (
                <option key={m} value={m}>
                  {monthName(m)}
                  {i === 0 && m === monthOptions()[0] ? " (this month)" : ""}
                </option>
              ))}
            </select>
          </Field>
          <div>
            <p className="mb-1.5 text-xs font-semibold text-foreground/70">
              Week<span className="text-danger"> *</span>
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {START_WEEKS.map((w) => (
                <label
                  key={w}
                  className={`rounded-lg border px-2 py-2 text-center text-sm transition ${exact ? "opacity-60" : "cursor-pointer hover:border-accent/60"} ${
                    shownWeek === w ? "border-accent bg-accent/10 font-semibold ring-1 ring-accent" : "border-foreground/15"
                  }`}
                >
                  <input type="radio" name="startWeek" value={w} checked={shownWeek === w} disabled={!!exact} onChange={() => setWeek(w)} className="sr-only" />
                  <span className="block">{weekLabel(w).replace(" week", "")}</span>
                  <span className="block text-[11px] text-foreground/55">{weekDays(shownMonth, w)}</span>
                </label>
              ))}
            </div>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Exact start date" hint="Optional">
            <input name="startsOn" type="date" value={exact} onChange={(e) => setExact(e.target.value)} className={inputCls} />
          </Field>
          <Field label="Ends on" hint="Optional">
            <input name="endsOn" type="date" defaultValue={str("endsOn", t?.endsOn ?? "")} className={inputCls} />
          </Field>
          <Field label="Last day to register" hint="Optional">
            <input name="registerBy" type="date" defaultValue={str("registerBy", t?.registerBy ?? "")} className={inputCls} />
          </Field>
        </div>
        <p className="rounded-lg bg-foreground/[0.04] px-3 py-2 text-xs text-foreground/70">
          Players will see: <span className="font-semibold text-foreground">{exact ? "the exact date" : `${weekLabel(shownWeek)} of ${monthName(shownMonth)}`}</span>.
          {exact
            ? " Month and week are taken from the exact date. Clear the date to choose a week instead."
            : " Registrations stay open until the first day of that week unless you set a last day."}
        </p>
      </Section>

      <Section n={3} title="Venue and details" hint="Shown on the public tournament page.">
        <Field label="Venue">
          <input name="venue" maxLength={LIMITS.venue} defaultValue={str("venue", t?.venue ?? "")} placeholder="Ground name and area" className={inputCls} />
        </Field>
        <Field label="Details" hint="Format, overs, prizes, rules, contact">
          <textarea name="description" rows={6} maxLength={LIMITS.description} defaultValue={str("description", t?.description ?? "")} className={inputCls} />
        </Field>
      </Section>

      <Section n={4} title="Entry fee and payment" hint="Players pay by UPI and upload a screenshot.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={`Entry fee per ${corporate ? "team" : "player"} (₹)`} hint="0 = free">
            <input name="entryFee" type="number" min={0} step="1" inputMode="decimal" defaultValue={str("entryFee", t ? String(t.entryFee) : "")} className={inputCls} />
          </Field>
          <Field label="UPI ID" hint="Shown under the QR code">
            <input name="upiId" maxLength={LIMITS.upiId} defaultValue={str("upiId", t?.upiId ?? "")} placeholder="e.g. prostyle@okaxis" className={inputCls} />
          </Field>
        </div>
        <ImageField label="UPI QR image" name="upiQr" current={qrPreview ?? t?.upiQrUrl ?? null} onChange={preview(setQrPreview)} square />
      </Section>

      <Section n={5} title="Poster" hint="The banner at the top of the tournament page and on its card.">
        <ImageField label="Tournament poster / banner" name="banner" current={bannerPreview ?? t?.bannerUrl ?? null} onChange={preview(setBannerPreview)} />
      </Section>

      <Section n={6} title="Settings">
        <div className="divide-y divide-foreground/10 rounded-xl border border-foreground/10">
          <Toggle name="jerseyEnabled" defaultChecked={checked("jerseyEnabled", t?.jerseyEnabled ?? true)} title="Players get a jersey">
            Ask for jersey size, name and number when registering.
          </Toggle>
          <Toggle name="registrationOpen" defaultChecked={checked("registrationOpen", t?.registrationOpen ?? true)} title="Registrations open">
            Players can register until the last day to register.
          </Toggle>
          <Toggle name="published" defaultChecked={checked("published", t?.published ?? true)} title="Show on the public Our tournaments page">
            Untick to hide the tournament while you set it up.
          </Toggle>
        </div>
      </Section>

      <div className="sticky bottom-3 z-10 flex flex-wrap items-center gap-3 rounded-2xl border border-foreground/10 bg-background/95 px-4 py-3 shadow-lg backdrop-blur">
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-accent px-6 py-2.5 text-sm font-bold uppercase tracking-wider text-accent-foreground shadow-sm hover:bg-accent-hover disabled:opacity-60"
        >
          {saving ? "Saving…" : t ? "Save changes" : "Create tournament"}
        </button>
        {state?.error && <p role="alert" className="text-sm font-medium text-danger">{state.error}</p>}
      </div>
    </form>
  );
}

function Section({ n, title, hint, children }: { n: number; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-foreground/10 bg-background p-4 shadow-sm sm:p-5">
      <header className="mb-4 flex items-start gap-3">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-foreground text-xs font-black text-background">{n}</span>
        <div>
          <h3 className="text-base font-bold leading-7">{title}</h3>
          {hint && <p className="text-xs text-foreground/60">{hint}</p>}
        </div>
      </header>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

function Toggle({ name, defaultChecked, title, children }: { name: string; defaultChecked: boolean; title: string; children: React.ReactNode }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 p-3.5 text-sm hover:bg-foreground/[0.02]">
      <input name={name} type="checkbox" defaultChecked={defaultChecked} className="mt-0.5 h-4 w-4 accent-accent" />
      <span>
        <span className="font-semibold">{title}</span>
        <span className="block text-xs text-foreground/60">{children}</span>
      </span>
    </label>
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
      <p className="text-xs font-semibold text-foreground/70">{label}</p>
      {current && (
        // eslint-disable-next-line @next/next/no-img-element -- uploaded image or local preview
        <img src={current} alt="" className={`rounded-xl border border-foreground/10 bg-white object-contain ${square ? "h-40 w-40 p-1" : "max-h-56 w-full max-w-md"}`} />
      )}
      <input name={name} type="file" accept={IMAGE_TYPES.join(",")} onChange={onChange} className={fileCls} aria-label={label} />
      {current && <p className="text-xs text-foreground/60">Choose a new file only to replace this image.</p>}
    </div>
  );
}

function Field({ label, hint, required, children }: { label: string; hint?: string; required?: boolean; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-semibold text-foreground/70">
        {label}
        {required && <span className="text-danger"> *</span>}
        {hint && <span className="font-normal text-foreground/50"> · {hint}</span>}
      </span>
      {children}
    </label>
  );
}
